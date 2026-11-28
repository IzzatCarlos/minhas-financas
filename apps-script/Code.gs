/**
 * Minhas Finanças — API (Google Apps Script)
 *
 * Este script transforma a planilha onde ele está instalado no "banco de dados"
 * do site. Ele guarda tudo em 3 abas:
 *   Lançamentos · Renda · Config
 *
 * Como instalar: veja o README do repositório (passo a passo).
 * A senha NÃO fica neste arquivo: defina pelo menu "Minhas Finanças > Definir senha".
 */

const ABAS = {
  lancamentos: { nome: 'Lançamentos', cols: ['id', 'desc', 'valor', 'pessoa', 'tipo', 'parcelas', 'inicio', 'fim', 'cat', 'cartao', 'criado', 'data'] },
  receitas:    { nome: 'Renda',       cols: ['id', 'desc', 'valor', 'inicio', 'fim'] },
};
const ABA_CONFIG = 'Config';

/* ---------- menu na planilha ---------- */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Minhas Finanças')
    .addItem('Definir senha do site', 'definirSenha')
    .addItem('Preparar abas', 'prepararAbas')
    .addToUi();
}

function definirSenha() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Senha do site', 'Crie uma senha (mínimo 6 caracteres). Você vai digitá-la no site uma vez em cada aparelho.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const s = r.getResponseText().trim();
  if (s.length < 6) { ui.alert('A senha precisa ter pelo menos 6 caracteres.'); return; }
  PropertiesService.getScriptProperties().setProperty('SENHA', s);
  prepararAbas();
  ui.alert('Senha salva. Agora faça a implantação como App da Web (veja o passo a passo).');
}

function prepararAbas() {
  Object.keys(ABAS).forEach(aba_);
  config_();
}

/* ---------- API ---------- */
function doGet() {
  return json_({ ok: true, msg: 'API Minhas Finanças ativa. Use o site para acessar.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'pedido_invalido' }); }

  const senha = PropertiesService.getScriptProperties().getProperty('SENHA');
  if (!senha) return json_({ ok: false, error: 'sem_senha' });
  if (String(req.key || '') !== senha) { Utilities.sleep(800); return json_({ ok: false, error: 'senha' }); }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, error: 'ocupado' });
  try {
    switch (req.action) {
      case 'ping': return json_({ ok: true });
      case 'all':  return json_({ ok: true, lancamentos: ler_('lancamentos'), receitas: ler_('receitas'), meta: lerMeta_() });
      case 'put':  gravar_(req.col, req.id, req.data); return json_({ ok: true });
      case 'putMany': return json_({ ok: true, n: gravarVarios_(req.col, req.items || []) });
      case 'del':  apagar_(req.col, req.id); return json_({ ok: true });
      case 'meta': gravarMeta_(req.data); return json_({ ok: true });
      default:     return json_({ ok: false, error: 'acao_desconhecida' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- helpers ---------- */
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function aba_(col) {
  const def = ABAS[col];
  if (!def) throw new Error('coleção inválida: ' + col);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(def.nome);
  if (!sh) sh = ss.insertSheet(def.nome);
  const head = sh.getRange(1, 1, 1, def.cols.length);
  if (head.getDisplayValues()[0].join('|') !== def.cols.join('|')) {
    head.setValues([def.cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  // tudo como texto puro: evita a planilha transformar "2026-11" em data
  sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat('@');
  return sh;
}

function config_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ABA_CONFIG);
  if (!sh) {
    sh = ss.insertSheet(ABA_CONFIG);
    sh.getRange('A1:A2').setNumberFormat('@').setValues([['dados (não edite)'], ['{}']]);
  }
  return sh;
}

function ler_(col) {
  const sh = aba_(col), cols = ABAS[col].cols, n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getDisplayValues()
    .filter(r => r[0])
    .map(r => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
}

function linha_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  const ids = sh.getRange(2, 1, n, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  return -1;
}

function gravar_(col, id, data) {
  if (!id) throw new Error('sem id');
  const sh = aba_(col), cols = ABAS[col].cols;
  const row = cols.map(c => (c === 'id' ? id : (data[c] === undefined || data[c] === null ? '' : String(data[c]))));
  const r = linha_(sh, id);
  if (r > 0) sh.getRange(r, 1, 1, cols.length).setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setNumberFormat('@').setValues([row]);
}

// grava vários de uma vez (importação de extrato): atualiza os que já existem e
// acrescenta os novos num único bloco, que é bem mais rápido
function gravarVarios_(col, items) {
  const sh = aba_(col), cols = ABAS[col].cols;
  const n = sh.getLastRow() - 1;
  const ids = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().map(r => r[0]) : [];
  const novos = [];
  items.forEach(it => {
    if (!it || !it.id) return;
    const row = cols.map(c => (c === 'id' ? it.id : (it.data[c] === undefined || it.data[c] === null ? '' : String(it.data[c]))));
    const i = ids.indexOf(it.id);
    if (i >= 0) sh.getRange(i + 2, 1, 1, cols.length).setValues([row]);
    else novos.push(row);
  });
  if (novos.length) sh.getRange(sh.getLastRow() + 1, 1, novos.length, cols.length).setNumberFormat('@').setValues(novos);
  return items.length;
}

function apagar_(col, id) {
  const sh = aba_(col), r = linha_(sh, id);
  if (r > 0) sh.deleteRow(r);
}

function lerMeta_() {
  try { return JSON.parse(config_().getRange('A2').getDisplayValue() || '{}'); } catch (x) { return {}; }
}

function gravarMeta_(data) {
  config_().getRange('A2').setNumberFormat('@').setValue(JSON.stringify(data || {}));
}

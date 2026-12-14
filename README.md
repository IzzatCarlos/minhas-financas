# Minhas finanças

Controle de gastos pessoais: fixos, parcelados e avulsos, separados por pessoa
(o que é meu e o que é de outras pessoas nos meus cartões), com dashboard do mês
e projeção dos próximos 12 meses.

- **Site:** GitHub Pages (este repositório). Não guarda nenhum dado.
- **Dados:** uma planilha do Google Sheets ("Minhas Finanças - App (banco de dados)"),
  acessada por um Google Apps Script com senha.

```
navegador ──► GitHub Pages (index.html)
                 │  fetch + senha
                 ▼
          Apps Script (App da Web) ──► Planilha: Lançamentos · Renda · Config
```

## Instalação (uma vez só)

### 1. Instalar o script na planilha
1. Abra a planilha **Minhas Finanças - App (banco de dados)** no Google Drive.
2. Menu **Extensões → Apps Script**.
3. Apague o que estiver no editor, cole todo o conteúdo de [`apps-script/Code.gs`](apps-script/Code.gs) e clique em **Salvar** (ícone de disquete).
4. Volte para a planilha e **recarregue a página** (F5). Aparece o menu **Minhas Finanças**.
5. **Minhas Finanças → Definir senha do site**. O Google pede autorização na primeira vez: *Continuar → escolha sua conta → Avançado → Acessar (não seguro) → Permitir*. (É o seu próprio script, por isso aparece esse aviso.) Depois digite a senha.

### 2. Publicar o script como App da Web
1. No editor do Apps Script: **Implantar → Nova implantação**.
2. Engrenagem ao lado de "Selecione o tipo" → **App da Web**.
3. *Executar como:* **Eu** · *Quem pode acessar:* **Qualquer pessoa**.
4. **Implantar** e copie o endereço que termina em **`/exec`**.

> "Qualquer pessoa" só quer dizer que o site consegue chamar o script. Sem a senha, o script não entrega nem altera nada.

### 3. Abrir o site
Abra `https://izzatcarlos.github.io/minhas-financas/`, cole o endereço `/exec` e digite a senha.
Para não precisar colar o endereço em cada aparelho, coloque ele em [`config.js`](config.js) (`window.API_URL = '...'`). **Nunca coloque a senha nesse arquivo.**

No celular: abra o site e use **Adicionar à tela inicial** para ele virar um "app".

## Atualizar o script depois
Se o `Code.gs` mudar: cole a nova versão, salve, e vá em **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar**. O endereço `/exec` continua o mesmo.

## Arquivos
| Arquivo | O que é |
|---|---|
| `index.html` | o app inteiro (telas, cálculos, gráficos) |
| `bi.js`, `bi.css` | a aba **Painel BI** (filtros, indicadores, gráficos e tabelas). Só lê os dados do app, não grava nada |
| `config.js` | endereço do Apps Script (opcional) |
| `apps-script/Code.gs` | a API que lê e grava na planilha |
| `manifest.webmanifest`, `sw.js`, `icon-*.png` | permitem instalar no celular |

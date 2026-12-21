# Etapas do Projeto — TreinAI (Assistente de Estudos)

Registro cronológico de progresso, alterações, adições e remoções realizadas pelos agentes no projeto.

---

## [Etapa 1] Planejamento e Inicialização
- **Adicionado**: Criação do arquivo `etapas.md` para rastreamento de progresso.
- **Planejado**: Estrutura desktop com Electron + Vite + React + TypeScript + Tailwind CSS + Lucide Icons + `pdfjs-dist`, seguindo fielmente o layout escuro minimalista enviado pelo usuário.

## [Etapa 2] Configuração de Ambiente e Electron
- **Adicionado**: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/vite-env.d.ts`.
- **Adicionado**: `electron/main.cjs` e `electron/preload.cjs` com janela sem bordas (`frame: false`, `transparent: true`) e handlers IPC para fechar/minimizar o aplicativo nativo.
- **Instalado**: Dependências `react`, `react-dom`, `lucide-react`, `pdfjs-dist`, `electron`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `concurrently`, `wait-on`.
- **Corrigido**: Executado `node node_modules/electron/install.js` para garantir o download do binário `electron.exe` (bloqueado pelo `allowScripts` do npm 11).

## [Etapa 3] Layout, Temas e Pomodoro
- **Adicionado**: `src/index.css` com variáveis CSS para tema escuro (padrão) e tema claro (`.theme-light`), além de regiões arrastáveis (`drag-region` / `no-drag`) e scrollbar minimalista.
- **Adicionado**: `src/components/PomodoroWidget.tsx` — quadrado no canto superior esquerdo do chat com timer configurável (minutos de foco e pausa), alternância Foco/Pausa, play/pause, reset e barra de progresso.

## [Etapa 4] Chat, Histórico de Conversas e Opções de IA
- **Adicionado**: `src/services/aiService.ts` com suporte unificado a Google Gemini, OpenAI, Anthropic e endpoints compatíveis com OpenAI (Groq, OpenRouter, Ollama).
- **Adicionado**: `src/components/ChatView.tsx` com área de mensagens, barra inferior arredondada e botão circular azul de envio.
- **Adicionado**: `src/components/OptionsView.tsx` com configuração de API (provedor, modelo, API Key, URL base, teste de conexão) e campo editável para **Comportamento da IA** (system prompt) com predefinições de estudo.
- **Adicionado**: `src/App.tsx` integrando barra lateral com os botões `Início (Chat)`, `Banco de Dados`, `Treinar questões` (Banco de Dados), `Treinar questões (IA)`, `Opções`, lista dinâmica de `Histórico de conversas`, alternância de tema claro/escuro e botão de fechar programa no topo direito.

## [Etapa 5] Banco de Dados (PDF) e Modos de Treino
- **Adicionado**: `src/services/pdfService.ts` com extração de texto de PDFs via `pdfjs-dist` e parser local de fallback para provas/gabaritos.
- **Adicionado**: `src/components/DatabaseView.tsx` para envio de PDFs de provas e gabaritos, extração de questões com 5 alternativas (A–E) via IA (ou parser local) e gerenciamento/exclusão de provas salvas.
- **Adicionado**: `src/components/PracticeView.tsx` atendendo os dois modos de treino:
  - **Treinar questões (Banco de Dados)**: utiliza exclusivamente questões extraídas das provas adicionadas pelo usuário (sem geração por IA).
  - **Treinar questões (IA)**: gera simulados inéditos de 5 alternativas por tema, quantidade e dificuldade usando a IA conectada.

## [Etapa 6] Verificação de Build
- **Verificado**: `npm run build` (`tsc && vite build`) executado com sucesso (0 erros de TypeScript, bundle gerado em `dist/`).
- **Observação**: `npm run dev:web` inicia a interface web via Vite (`http://localhost:5173`). Para rodar em janela desktop Electron (`npm run dev`), caso `node_modules/electron/dist/electron.exe` não esteja presente no ambiente, remova `node_modules/electron` e execute `npm install` em um terminal com acesso à rede.

## [Etapa 7] Refinamentos de Interface e Usabilidade
- **Alterado** (`src/App.tsx`): Removida a borda externa arredondada (`rounded-[22px] border`) para melhor uso em tela cheia na web.
- **Alterado** (`src/App.tsx`): Renomeado o botão de navegação lateral de `Início (Chat)` para `Chat`.
- **Alterado** (`src/components/PracticeView.tsx`): Substituído o seletor fixo (3, 5, 10) por um campo numérico (`1` a `50`) em **Treinar questões (IA)** para o usuário escolher livremente a quantidade de questões.
- **Corrigido** (`src/index.css`): Sincronizada a transição de cores (`background-color`, `border-color`, `color` em `180ms ease`) entre tema escuro e tema claro para todos os elementos simultaneamente.

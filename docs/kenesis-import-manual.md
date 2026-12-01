# Manual Operacional e Guia de Configuração: Kenesis Import

Este documento descreve como configurar as credenciais do Google Cloud Console e como a equipe da Kenesis Imobiliária opera o módulo **Kenesis Import** para sincronizar materiais do Google Drive, extrair dados e aprovar novos imóveis com segurança.

---

## 1. Configuração Externa: Google Cloud Console (OAuth 2.0)

Para que o sistema conecte com segurança ao Google Drive da Kenesis, é necessário criar credenciais OAuth 2.0 no Google Cloud Console com permissão exclusiva de **leitura** (`drive.readonly`).

### Passo 1: Criar ou Selecionar o Projeto
1. Acesse o [Google Cloud Console](https://console.cloud.google.com/).
2. Faça login com a conta Google corporativa da Kenesis.
3. No topo da página, clique no seletor de projetos e clique em **Novo Projeto** (ex: `Kenesis Imobiliária`).

### Passo 2: Ativar a Google Drive API
1. No menu lateral esquerdo, vá em **APIs e Serviços** → **Biblioteca**.
2. Pesquise por **Google Drive API**.
3. Clique em **Google Drive API** e clique no botão **Ativar**.

### Passo 3: Configurar a Tela de Consentimento OAuth
1. Vá em **APIs e Serviços** → **Tela de permissão OAuth**.
2. Selecione o tipo de usuário:
   - Se possuir Google Workspace institucional da Kenesis: selecione **Interno** (assim qualquer pessoa da equipe pode conectar sem restrições).
   - Se usar conta Gmail comum (@gmail.com): selecione **Externo**.
3. Preencha os campos obrigatórios:
   - **Nome do app**: `Kenesis Import`
   - **E-mail para suporte do usuário**: seu e-mail de administrador
   - **Dados de contato do desenvolvedor**: seu e-mail
4. Na etapa de **Escopos (Scopes)**, clique em **Adicionar ou remover escopos** e selecione:
   - `https://www.googleapis.com/auth/drive.readonly` *(Permite visualizar os metadados e baixar arquivos do Drive, sem nenhuma permissão de exclusão ou edição)*.
5. Se o app estiver em modo *Externo / Teste*, adicione os e-mails dos usuários da Kenesis na seção **Usuários de teste**.
6. Salve e conclua.

### Passo 4: Criar as Credenciais OAuth 2.0
1. No menu lateral, clique em **Credenciais** → **Criar Credenciais** → **ID do cliente OAuth**.
2. Selecione **Tipo de aplicativo**: **Aplicativo da Web**.
3. Defina o **Nome**: `Kenesis Web Admin`.
4. Em **Origens JavaScript autorizadas**, adicione:
   - `http://localhost:3000` (desenvolvimento local)
   - `https://kenesis-site.vercel.app` (produção na Vercel)
   - `https://kenesisimobiliaria.com` (domínio oficial)
5. Em **URIs de redirecionamento autorizados**, adicione exatamente:
   - `http://localhost:3000/api/auth/google/callback` (desenvolvimento local)
   - `https://kenesis-site.vercel.app/api/auth/google/callback` (produção na Vercel)
6. Clique em **Criar**.
7. O Google exibirá seu **ID do Cliente** e a **Chave Secreta do Cliente**.

### Passo 5: Adicionar as Variáveis de Ambiente
Copie as credenciais e adicione no arquivo `.env.local` (local) e nas variáveis de ambiente da Vercel (Produção):

```env
# Google Drive OAuth (Kenesis Import)
GOOGLE_CLIENT_ID=seu_client_id_aqui.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=sua_chave_secreta_aqui
GOOGLE_REDIRECT_URI=https://kenesis-site.vercel.app/api/auth/google/callback
GOOGLE_DRIVE_ROOT_FOLDER_ID=1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI
```

---

## 2. Fluxo Operacional: Como Usar o Kenesis Import

O fluxo foi desenhado para ser intuitivo e 100% seguro contra publicações automáticas indevidas.

### Etapa 1: Conectar o Google Drive
1. Entre no painel da Kenesis: [https://kenesis-site.vercel.app/admin](https://kenesis-site.vercel.app/admin).
2. No menu lateral, clique em **Kenesis Import**.
3. No card **Google Drive Kenesis**, clique no botão **Conectar Google Drive**.
4. Você será redirecionado para a tela oficial de consentimento da Google.
5. Selecione a conta corporativa da Kenesis e aprove o acesso de leitura.
6. Ao retornar, o status passará para **Conectado**.

### Etapa 2: Sincronizar Materiais
1. Clique no botão verde **Sincronizar Pasta do Drive** no topo direito.
2. O sistema varre a pasta autorizada (`1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI`).
3. O motor lê os arquivos, identifica se há PDFs (lâminas comerciais), planilhas (tabelas de preços e metragens) e fotografias.
4. Os dados são consolidados automaticamente e os rascunhos são gerados em staging.

### Etapa 3: Revisão Humana e Curadoria
1. Vá para **Rascunhos de Imóveis** (`/admin/import/rascunhos`).
2. O sistema lista cada imóvel/empreendimento identificado, indicando:
   - **Avisos de Possível Duplicidade**: Alerta se o imóvel já existe no catálogo ou se o slug/nome coincide.
   - **Conflito de Fontes**: Alerta caso haja divergência entre dois documentos (ex: preço na planilha diferente do PDF).
   - **Campos Pendentes**: Destaca campos essenciais não encontrados para que você preencha manualmente.
3. Clique em **Revisar**:
   - **Coluna Esquerda**: Edite qualquer informação (Título, Slug, Tipo, Preço, Metragem, Quartos, Bairro, etc.).
   - **Coluna Direita (Curadoria de Imagens)**: Selecione ou desmarque fotos que devem entrar no catálogo oficial, e clique em *Tornar Capa* para escolher a foto principal.
   - **Documentos de Origem**: Links diretos para abrir os PDFs ou planilhas originais no Google Drive caso queira tirar dúvidas.
4. Se quiser continuar mais tarde, clique em **Salvar Alterações do Rascunho**.

### Etapa 4: Aprovação e Cadastro Oficial
1. Após conferir os dados e fotos, clique em **Aprovar e Criar Imóvel Oficial**.
2. **O que o sistema faz nos bastidores**:
   - Faz o download seguro das fotos selecionadas do Google Drive.
   - Envia as fotos para o Supabase Storage oficial (bucket `properties`).
   - Insere o imóvel na tabela oficial `properties` com status **RASCUNHO**.
   - Vincula as imagens na tabela oficial `propertyImages`.
   - Atualiza o status do rascunho de importação para **Importado**.
3. **Regra de Ouro**: Nenhum imóvel vai ao ar publicamente de forma automática.
4. Para publicar o imóvel no site oficial, vá até a aba **Imóveis** (`/admin/imoveis`) e utilize o fluxo habitual de publicação da Kenesis.

---

## 3. Matriz de Permissões de Usuários

O módulo é integrado ao sistema de RBAC do painel:
- `import.read`: Permite visualizar o painel do Kenesis Import, métricas e explorador de arquivos.
- `import.sync`: Permite disparar sincronizações com o Google Drive.
- `import.review`: Permite revisar e editar rascunhos em staging.
- `import.approve`: Permite aprovar rascunhos e criar registros oficiais no catálogo de imóveis.

Usuários com papel `admin` ou `isMaster` possuem acesso total por padrão. Para corretores, as permissões podem ser atribuídas individualmente no gerenciamento de usuários (`/admin/usuarios`).

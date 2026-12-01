# Manual Operacional: Kenesis Import

Este documento descreve como a equipe da Kenesis Imobiliária utiliza o módulo **Kenesis Import** para importar materiais de imóveis e empreendimentos (PDFs, planilhas, pastas e arquivos `.zip` do Google Drive), revisar os dados extraídos e aprovar novos cadastros com segurança.

---

## 1. Fluxo Principal: Importação por Upload Direto, Pasta ou `.ZIP` (Sem Configuração Externa)

O módulo funciona imediatamente sem necessidade de configurar APIs ou chaves no Google Cloud.

### Passo 1: Preparar os Materiais
- **Se os arquivos estão no Google Drive (navegador):** clique com o botão direito na pasta do imóvel/empreendimento no Google Drive e escolha **Fazer download** (o Google gera automaticamente um arquivo `.zip` com toda a estrutura de subpastas, fotos, plantas, PDFs e planilhas).
- **Se os arquivos estão no computador:** você pode selecionar a pasta inteira ou múltiplos arquivos soltos.

### Passo 2: Enviar no Painel (`Kenesis Import`)
1. Acesse o painel administrativo da Kenesis e entre em **Kenesis Import** (`/admin/import`).
2. Arraste o arquivo `.zip`, a pasta do imóvel ou os arquivos soltos para a área de upload (ou use os botões **Selecionar Arquivos ou .ZIP** / **Selecionar Pasta Inteira**).
3. Confira ou ajuste o **Nome do Imóvel / Empreendimento** sugerido automaticamente.
4. Clique em **Processar e Criar Rascunho para Revisão**.
   - Arquivos `.zip` são descompactados diretamente no navegador.
   - PDFs e planilhas (`.xlsx`, `.xls`, `.csv`) são analisados no servidor para extrair valores, condomínio, IPTU, metragem, quartos, suítes, vagas, bairro e diferenciais.
   - Fotos e plantas são classificadas automaticamente (`fachada`, `planta`, `interior`, `area_comum`, `perspectiva`, `outro`) e enviadas com segurança para staging no Supabase Storage.
   - O sistema verifica duplicidades no catálogo oficial e identifica conflitos entre fontes ou campos faltantes.

### Passo 3: Revisão Humana e Curadoria
1. Na página do rascunho (`/admin/import/rascunhos/[id]`):
   - **Alertas**: revise avisos de possível duplicidade, conflitos de valores entre documentos e campos pendentes.
   - **Formulário**: edite ou complete os campos extraídos. Clique em **Salvar Alterações do Rascunho** se quiser continuar depois.
   - **Curadoria de Imagens**: visualize as miniaturas reais, altere categorias se necessário, remova imagens indesejadas e escolha a foto **Capa**.

### Passo 4: Aprovação e Cadastro Oficial
1. Clique em **Aprovar e Criar Imóvel Oficial**.
2. O sistema copia as imagens aprovadas para a pasta definitiva do slug no Supabase Storage (bucket `properties`) e cria o imóvel na tabela oficial `properties` sempre com status **Rascunho**.
3. **Regra de Segurança**: nenhum imóvel importado é publicado automaticamente no site. A publicação final é feita manualmente em **Imóveis** (`/admin/imoveis`).

---

## 2. Matriz de Permissões de Usuários

O módulo respeita o controle de acesso por permissões em **Usuários** (`/admin/usuarios`):
- `import.read`: visualizar o painel Kenesis Import, rascunhos e histórico de arquivos.
- `import.sync`: enviar novos lotes de arquivos / `.zip` (ou sincronizar Google Drive).
- `import.review`: editar dados e imagens de rascunhos em staging e rejeitar rascunhos.
- `import.approve`: aprovar rascunhos e criar imóveis no catálogo oficial.

Usuários com papel `admin` ou `isMaster` possuem acesso total por padrão.

---

## 3. (Opcional) Conexão Direta com Google Drive API via OAuth 2.0

Caso no futuro a imobiliária queira sincronizar a pasta `1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI` diretamente pela nuvem sem baixar o `.zip`, o código de integração OAuth (`drive.readonly`) já está incluído de forma opcional no rodapé da tela `/admin/import`. Para ativá-lo, configure no Google Cloud Console (escopo `https://www.googleapis.com/auth/drive.readonly`) e defina nas variáveis de ambiente:

```env
GOOGLE_CLIENT_ID=seu_client_id_aqui.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=sua_chave_secreta_aqui
GOOGLE_REDIRECT_URI=https://kenesis-site.vercel.app/api/auth/google/callback
GOOGLE_DRIVE_ROOT_FOLDER_ID=1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI
```

# satindex
₿ Aplicação open-source para monitoramento do poder de compra em reais e satoshis, utilizando OCR de notas fiscais, cotações históricas do Bitcoin e indicadores de inflação.

## Acesso e suporte

Use o [SatIndex no endereço oficial](https://satindex.onrender.com/). Acesse [Ajuda e contato](https://satindex.onrender.com/ajuda.html) para dúvidas e erros. Issues no GitHub continuam disponíveis para colaboradores técnicos.

O SatIndex nunca pede seed, chave privada, conexão de carteira ou envio de backup ao suporte. Para ativar o contato na página de ajuda, defina `SUPPORT_EMAIL` no Render com uma caixa de suporte monitorada e faça o deploy. O endereço será público. Sem essa variável, a página oferece as orientações de autoatendimento. Para relatar um problema, use uma nota fictícia ou um exemplo sem dados pessoais ou de compra reais.

## Login opcional com Google

Para habilitar a conta, crie um cliente OAuth do tipo aplicação web no Google Cloud e registre a URI de redirecionamento exata `https://satindex.onrender.com/login/oauth2/code/google`. Configure `SPRING_PROFILES_ACTIVE=google`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no ambiente do serviço e faça o deploy. Para outro domínio HTTPS, ajuste também `GOOGLE_REDIRECT_URI` e registre o mesmo endereço no Google.

O perfil padrão permite usar as notas locais sem cadastrar credenciais. Com o perfil Google, a sessão expira após 30 minutos de inatividade ou ao reiniciar a instância. O botão de saída encerra a sessão do SatIndex. Em dispositivos compartilhados as notas locais continuam disponíveis no mesmo perfil do navegador. As notas locais ficam acessíveis na opção “Neste navegador”.

## Notas sincronizadas com PostgreSQL

Para ativar a sincronização, disponibilize um banco PostgreSQL e configure no serviço do Render ou no grupo vinculado ao serviço.

| Variável | Valor |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `google,sync` |
| `JDBC_DATABASE_URL` | `jdbc:postgresql://HOST:5432/BANCO`, com os parâmetros TLS exigidos pelo provedor |
| `DATABASE_USERNAME` | Usuário do banco |
| `DATABASE_PASSWORD` | Senha do banco |

Mantenha as credenciais Google já configuradas e faça o deploy. O usuário do banco precisa de permissão para criar as tabelas. Flyway aplica a migration de notas e itens na inicialização. O perfil `google` isolado continua permitindo login com histórico local.

Após login, “Minha conta” passa a salvar e carregar as notas da conta. “Neste navegador” permite consultar os registros anteriores. Fotos e OCR permanecem no dispositivo. Em “Minha conta”, copie as notas deste navegador ou selecione um backup JSON. Confira a quantidade antes de confirmar. Falhas preservam o histórico local. Repetir a cópia usa os mesmos identificadores. Uma nota divergente na conta interrompe a importação sem sobrescrevê-la.

A conta usa a combinação de emissor e identificador do Google para identificar o proprietário. As notas da conta ficam em memória na página e no banco. Atualize o histórico da conta para buscar alterações feitas em outro dispositivo. O conteúdo salvo no navegador continua acessível no mesmo perfil local ao sair da conta.

A gravação usa o ID da nota e sua versão. Um reenvio idêntico após timeout recupera o resultado anterior. Uma edição sobre uma versão antiga retorna HTTP 409 e mantém o formulário preenchido. O usuário pode copiar suas alterações, cancelar a edição e atualizar o histórico antes de reaplicá-las. A nota e seus itens são gravados na mesma transação.

A API oferece `GET /api/sync/receipts?limit=50&cursor=UUID` e `PUT /api/sync/receipts/UUID`. A escrita exige sessão, CSRF e a versão esperada (zero para criação). A listagem retorna `receipts` e `nextCursor`. Cada página tem no máximo 100 notas.

A CI executa testes de integração com PostgreSQL 16. Para executá-los localmente, informe `SATINDEX_TEST_DB_URL`, `DATABASE_USERNAME` e `DATABASE_PASSWORD` apontando para um banco descartável, pois a suíte limpa suas tabelas. Sem `SATINDEX_TEST_DB_URL`, os testes de integração são ignorados.

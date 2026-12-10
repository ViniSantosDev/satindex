# satindex
₿ Aplicação open-source para monitoramento do poder de compra em reais e satoshis, utilizando OCR de notas fiscais, cotações históricas do Bitcoin e indicadores de inflação.

## Acesso e suporte

Use o [SatIndex no endereço oficial](https://satindex.onrender.com/). Acesse [Ajuda e contato](https://satindex.onrender.com/ajuda.html) para dúvidas e erros. Issues no GitHub continuam disponíveis para colaboradores técnicos.

O SatIndex nunca pede seed, chave privada, conexão de carteira ou envio de backup ao suporte. Para ativar o contato na página de ajuda, defina `SUPPORT_EMAIL` no Render com uma caixa de suporte monitorada e faça o deploy. O endereço será público. Sem essa variável, a página oferece as orientações de autoatendimento. Para relatar um problema, use uma nota fictícia ou um exemplo sem dados pessoais ou de compra reais.

## Login opcional com Google

Para habilitar a conta, crie um cliente OAuth do tipo aplicação web no Google Cloud e registre a URI de redirecionamento exata `https://satindex.onrender.com/login/oauth2/code/google`. Configure `SPRING_PROFILES_ACTIVE=google`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no ambiente do serviço e faça o deploy. Para outro domínio HTTPS, ajuste também `GOOGLE_REDIRECT_URI` e registre o mesmo endereço no Google.

O perfil padrão permite usar as notas locais sem cadastrar credenciais. Com o perfil Google, a sessão expira após 30 minutos de inatividade ou ao reiniciar a instância. O botão de saída encerra a sessão do SatIndex. Em dispositivos compartilhados as notas locais continuam disponíveis no mesmo perfil do navegador. A sincronização dos registros será implementada na issue #6.

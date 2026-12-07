<<<<<<< HEAD
# SatIndex Brasil
MVP público de conversão BRL/sats, observações de preços e comparação com IPCA. Não realiza transações, não recebe seed nem exige login.

## Rodar localmente
Java 21 e Gradle 8.14: `gradle bootRun` ou `docker build -t satindex .` e `docker run --rm -p 8080:8080 -e COINGECKO_API_KEY satindex`. Abra http://localhost:8080. Para maior confiabilidade, crie uma chave Demo gratuita em https://www.coingecko.com/en/api e defina COINGECKO_API_KEY no ambiente (opcional conforme acesso público disponível). Não coloque a chave no Git.

## Deploy gratuito
1. Crie um repositório GitHub e envie o conteúdo desta pasta (git init, git add ., git commit -m "Initial MVP", git branch -M main, git remote add origin URL, git push -u origin main).
2. No https://dashboard.render.com, selecione New > Blueprint, conecte o repositório e informe COINGECKO_API_KEY quando solicitado. Alternativamente New > Web Service, runtime Docker, plano Free, health check /health.
3. Abra a URL HTTPS atribuída. O plano gratuito dorme após 15 minutos de inatividade e pode demorar para iniciar. Consulte https://render.com/docs/free. Não selecione planos pagos.

## Método
- Sats = BRL / BTCBRL * 100.000.000. Conversão indicativa, sem taxas.
- Inflação individual = (último preço / primeiro preço - 1) * 100, para mesma quantidade e qualidade. Não é índice nacional nem cesta ponderada.
- Variação em sats compara observações em datas com cotação diária UTC disponível. Ausência de dado aparece como —. O gráfico de preço fixo é contrafactual, não representa preços passados reais.
- IPCA acumulado: produto dos fatores mensais dos últimos 12 meses publicados (SGS 433 do BCB).
- Histórico de mercado solicitado: 365 dias, sujeito às limitações da API Demo. Dados pessoais permanecem no navegador, inclusive após restart do Render, mas podem desaparecer se limpar o navegador. Exporte backups; não há sincronização entre dispositivos.

## Segurança e limites
API somente leitura, destinos externos fixos, cache compartilhado de 15 minutos, intervalo mínimo entre tentativas de 60 segundos, timeouts HTTP, política CSP restritiva, Spring Security, container sem root, sem CORS aberto, sem segredos no frontend. HTTPS gerenciado pelo Render. LocalStorage não é criptografado: evite dados sensíveis e computadores compartilhados. Cache em RAM desaparece ao reiniciar. Não há rate limit distribuído nem auditoria de segurança; para uso público intenso, adicione proteção na borda e monitore quotas. Revise versões e vulnerabilidades antes de publicar.

## Estrutura
`src/main/kotlin` backend, `src/main/resources/static` frontend, `Dockerfile` e `render.yaml` deploy.

## V2 — notas de supermercado

Docker build instala os arquivos OCR no próprio site. Para rodar via IntelliJ/Gradle sem Docker, execute `sh setup-ocr.sh` (Node/npm necessários; no Windows use Git Bash) antes de iniciar o backend. Sem isso, a entrada de texto manual continua disponível. A primeira instalação precisa de internet. O navegador baixa o modelo português do próprio servidor e processa a foto localmente. Não há API paga de IA.

Abra a seção Importar nota, selecione uma foto, leia, revise data e itens, confirme. O parser é heurístico, não reconhece todos os formatos e exige revisão. Informe o total líquido por linha, quantidade comprada e nome com embalagem. O comparador agrupa pelo nome normalizado (maiúsculas/minúsculas e espaços); não faz matching semântico. Cotação diária CoinGecko disponível para a data é salva junto à nota; quando não disponível, fica nula até aparecer no histórico. Não representa cotação exata no instante da compra. Backup de notas é separado do backup da cesta original. Dados e fotos não são enviados ao backend; fotos não são persistidas. Notas ficam no LocalStorage, portanto faça backup. QR Code, XML, índice ponderado e embeddings não fazem parte desta versão. O Docker e o OCR real ainda precisam ser testados no ambiente de execução.

## V2.1 — organização do backend

Pacotes por funcionalidade: `market/api` (HTTP), `market/application` (caso de uso e interfaces), `market/domain` (modelos), `market/infrastructure` (clientes externos), `config` (segurança e relógio), `health` (health check). `Application.kt` contém apenas bootstrap. O serviço usa injeção por construtor e relógio substituível para testar cache. O contrato JSON e as chaves de armazenamento do navegador foram preservados. O frontend legado continua em JavaScript clássico, sem migração para framework nesta revisão. Execute `gradle test` para validar os testes de contexto e serviço. A compilação JVM não foi executada no ambiente de autoria.

## V2.2 — webcam e frontend modular

1. Abra a aplicação em `http://localhost:8080` no computador ou na URL HTTPS do deploy. Acesso por IP de rede local via HTTP normalmente não permite câmera.
2. Em Importar nota, clique em **Abrir câmera**, autorize o navegador, enquadre o cupom e clique em **Capturar foto**.
3. Confira a prévia; **Tirar outra foto** reabre a câmera, **Descartar foto** limpa a imagem, **Ler foto** executa o OCR. Upload permanece disponível. A câmera é desligada após captura, cancelamento, navegação ou ocultação da página. Não se solicita microfone.
4. Revise os dados e confirme o registro. A imagem fica em memória e não é enviada ao servidor ou gravada em armazenamento local. Exporte o histórico JSON para preservar seus registros.

O frontend usa ES Modules nativos em `static/js`: `services` para câmera, OCR e mercado; `domain` para parser; `features` para conversor, captura, notas e histórico; `shared` para funções comuns. Sem framework ou bundler adicional. A persistência das notas e da cesta continua encapsulada nas respectivas features e usa as chaves anteriores de LocalStorage. CSP permite `blob:` apenas nas diretivas necessárias à prévia e aos workers; Permissions-Policy restringe câmera à própria origem e desativa microfone. 

Validação: `npm test` e `npm run check` com Node 22; os testes simulam a API de câmera, não utilizam hardware real. O pipeline CI e Docker executam os testes de frontend. Teste manual recomendado: permissão negada, cancelamento durante solicitação, captura e nova captura, envio de arquivo, OCR de nota real, navegação e reabertura. Não foi compilado o backend nem realizado teste real de webcam/OCR no ambiente de autoria. Para utilizar OCR sem Docker, execute `sh setup-ocr.sh` antes de `gradle bootRun`.
=======
# satindex
₿ Aplicação open-source para monitoramento do poder de compra em reais e satoshis, utilizando OCR de notas fiscais, cotações históricas do Bitcoin e indicadores de inflação.
>>>>>>> 1fdb8e9da42f7094a71ea1d10adb7900c865758a

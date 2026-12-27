<a id="en"></a>
**EN** | [ES](#es)

# Annona

Self-hosted weekly meal planner that starts from your budget, real supermarket prices and what you already have at home. It works out the cheapest shopping list that covers your nutrition targets and turns it into a menu with recipes.

## Technologies

- Server: Python 3.12, FastAPI, SQLModel, Alembic and SQLite
- Calculation: SciPy (HiGHS solver), Pydantic and RapidFuzz
- AI: LiteLLM, to change provider without touching the code, and the MCP SDK
- App: React Native with Expo, TypeScript and TanStack Query
- Tools: uv, Ruff, pytest, Hypothesis, Jest, Docker Compose and GitHub Actions

<p>
  <img src="docs/screenshots/today.png" width="240" alt="Today screen with the recipe of the day">
  <img src="docs/screenshots/shopping.png" width="240" alt="Shopping list with prices and total">
  <img src="docs/screenshots/recipe.png" width="240" alt="Recipe with ingredients and steps">
</p>

Screenshots of the demo mode: the store, its prices and the dish names are invented.

[Quick start](#en-start) · [How it works](#en-how) · [New concepts](#en-concepts) · [Development](#en-dev) · [Documentation](#en-docs)

Status: alpha (v0.1.0). Planning, shopping list, recipes, receipts and chat work end to end and have tests, but there will be changes. See the [CHANGELOG](CHANGELOG.md).

## What it does

- Calculates how many packs of each product to buy, without going over the budget.
- Writes a menu for the days and meals you choose, with the exact portion for each person.
- Reads photos of receipts and updates the pantry and prices once you confirm each line.
- Respects allergies, diets and the kitchen appliances you have.
- Includes a chat that proposes changes, and an MCP server to use it from Claude, Gemini and other assistants.
- Supports other supermarkets through plugins.

<a id="en-start"></a>
## Quick start

You need [Docker](https://docs.docker.com/get-docker/) with Compose v2. Demo mode does not need an AI key or a real store.

```bash
git clone https://github.com/Kenobiiii/Annona.git && cd Annona
```

```bash
cp .env.example .env
```

In `.env`, set `ANNONA_API_TOKEN` to a long random secret and uncomment `ANNONA_FAKE_LLM=1`. This generates a secret:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Start the server and load the demo store:

```bash
docker compose up -d
```

```bash
docker compose exec api /app/.venv/bin/python -m annona_server.seed --demo-store
```

Check that it responds:

```bash
curl http://localhost:8000/health
```

To create your first menu, open <http://localhost:8000/docs>, press Authorize, paste the token and call, in this order:

1. `PUT /api/v1/household` to set the budget.
2. `POST /api/v1/profiles` to add a person.
3. `POST /api/v1/plans` to generate the menu. It returns a job, which you follow at `GET /api/v1/jobs/{id}`.
4. `GET /api/v1/plans/{id}` to read it.

Stop it, keeping the data:

```bash
docker compose down
```

Stop it and delete the database as well:

```bash
docker compose down --volumes
```

For real use, remove `ANNONA_FAKE_LLM`, add your AI provider's key and load real prices: [self-hosting guide](docs/self-hosting.md). To install the Android app, see [releasing](docs/releasing.md) or run it with [Expo Go](docs/app.md).

<a id="en-how"></a>
## How it works

```mermaid
flowchart TD
    A[Android app] -->|REST with token| S[FastAPI server]
    M[MCP clients] -->|stdio or HTTP| S
    S --> D[(SQLite)]
    S --> C[core: nutrition, optimiser, planner]
    S --> P[providers: supermarket plugins]
    S --> L[AI provider, through LiteLLM]
```

The rule behind the whole design is that code does the calculations and the AI only handles language and images. Calories, money and quantities are ordinary functions with tests. The model classifies products, reads receipts, proposes dishes and writes recipes, and its answers are validated before they are used.

A weekly menu goes through these steps:

1. The optimiser chooses the cheapest purchase that meets the targets, using the pantry first.
2. The model receives those products and drafts one dish for each meal.
3. The code rescales the amounts so each day matches the energy the person needs.
4. A linear programme adjusts the portions and checks stock, allergies and appliances.
5. If something fails, the model gets one chance to correct it, with the exact problems listed. If it still fails, the menu is rejected and the app explains why.

`core/` has no network, disk or database access, which is why it can be tested on its own. Data stays on your server, except what is sent to the AI provider you configure. There is no telemetry.

<a id="en-concepts"></a>
### New concepts

**Mixed-integer programming.** A way of finding the best solution when some variables can only be whole numbers. You cannot buy 1.3 packs of rice, but you can eat 130 g of one. Each product therefore has an integer variable (packs bought) and a real one (amount eaten). This constraint links them: nobody eats more than what is in the pantry plus what is bought.

```python
for i, cand in enumerate(cands):  # availability (always hard)
    self._row({con[i]: 1.0, i: -float(cand.pack_basis)}, -INF, float(cand.stock_basis))
```

It is solved with `scipy.optimize.milp`. If there is no solution, a second model allows each target to be missed by as little as possible, and that gives a useful explanation, such as how much money is needed.

**Biproportional fitting.** Models write typical home portions and do not do the arithmetic well. The code alternately scales each product, to match what was going to be used, and each day, to match the energy target. The dishes and their proportions are kept, and only the amounts change.

**Tool registry and MCP.** MCP is a protocol that lets an AI assistant use external tools. The eleven tools are defined once and shared by the MCP server and the app's chat. Each one completes a whole task, because every definition is sent to the model on every turn.

**Changes that need confirmation.** In the chat, the model cannot modify anything. When it asks to use a tool that writes, the server saves a pending proposal, and it only runs when the person presses Confirm. If a product name contained hidden instructions, the most they could achieve is a proposal that you can refuse.

**Evals.** Tests that measure the quality of a model's answers against correct examples. Classifying 87 real products, simple rules get 20.7 % right. The chosen prompt averaged 99.2 % in one round of three runs and 97.7 % in another, a reminder that a single run is not enough to compare prompts. Method and results are in [evals](docs/evals.md).

## Structure

```
core/        calculation library: domain, nutrition, optimiser and planner
providers/   supermarket plugins (Open Prices, Mercadona) and a template
server/      REST API, MCP server, chat, receipts, database and migrations
app/         Android app
evals/       datasets and results of the AI evaluations
docs/        guides and technical documentation
scripts/     smoke tests, fixtures and API export
```

<a id="en-dev"></a>
## Development

You need [uv](https://docs.astral.sh/uv/), which installs Python 3.12, and Node.js LTS for the app.

```bash
uv sync
```

```bash
uv run ruff check . && uv run pytest
```

For the app:

```bash
cd app && npm ci
```

```bash
npm run lint && npm run typecheck && npm test
```

<a id="en-docs"></a>
## Documentation

| Topic | Guides |
|---|---|
| Use | [Self-hosting](docs/self-hosting.md), [remote access](docs/remote-access.md), [app](docs/app.md), [AI assistants](docs/mcp.md) |
| Design | [Architecture](docs/architecture.md), [data model](docs/data-model.md), [optimiser](docs/optimizer.md), [planner](docs/planner.md), [nutrition](docs/nutrition.md) |
| Features | [Receipts](docs/receipts.md), [recipes](docs/recipes.md), [shopping](docs/shopping.md), [chat](docs/chat.md), [evals](docs/evals.md) |
| Contributing | [Add a supermarket](docs/adding-a-supermarket.md), [first tasks](docs/good-first-issues.md), [security](docs/security.md) |

## Notices

- This is not medical advice. Targets and menus are estimates. Consult a professional before changing your diet, especially if you have a medical condition, are pregnant or have a history of eating disorders.
- The project is not affiliated with any supermarket. You are responsible for complying with the terms of each store whose plugin you enable.
- The Mercadona plugin is disabled by default. Mercadona has no public API and its `robots.txt` disallows the endpoints the plugin uses. Enabling it requires accepting a notice, and it never downloads the whole catalogue.
- Prices and nutrition values may be out of date. Estimated ones are always marked.
- Crowdsourced prices come from [Open Prices](https://prices.openfoodfacts.org) (ODbL 1.0) and the sample nutrition data from USDA FoodData Central (public domain).

## Contributing and licence

Contributions are welcome. Start with [CONTRIBUTING](CONTRIBUTING.md) (commits need a DCO sign-off) and the [code of conduct](CODE_OF_CONDUCT.md).

Licence: [AGPL-3.0-or-later](LICENSE). If you offer a modified version as a network service, you must make its source available to its users.

<a id="es"></a>
[EN](#en) | **ES**

# Annona

Planificador semanal de comidas autoalojado que parte de tu presupuesto, los precios reales del supermercado y lo que ya tienes en casa. Calcula la compra más barata que cubre tus objetivos de nutrición y la convierte en un menú con recetas.

## Tecnologías

- Servidor: Python 3.12, FastAPI, SQLModel, Alembic y SQLite
- Cálculo: SciPy (solver HiGHS), Pydantic y RapidFuzz
- IA: LiteLLM, para cambiar de proveedor sin tocar el código, y el SDK de MCP
- App: React Native con Expo, TypeScript y TanStack Query
- Herramientas: uv, Ruff, pytest, Hypothesis, Jest, Docker Compose y GitHub Actions

<p>
  <img src="docs/screenshots/today.png" width="240" alt="Pantalla de hoy con la receta del día">
  <img src="docs/screenshots/shopping.png" width="240" alt="Lista de la compra con precios y total">
  <img src="docs/screenshots/recipe.png" width="240" alt="Receta con ingredientes y pasos">
</p>

Capturas del modo demo: la tienda, los precios y los nombres de los platos son inventados.

[Inicio rápido](#es-start) · [Cómo funciona](#es-how) · [Conceptos nuevos](#es-concepts) · [Desarrollo](#es-dev) · [Documentación](#es-docs)

Estado: alfa (v0.1.0). El menú, la lista de la compra, las recetas, los tickets y el chat funcionan de principio a fin y tienen tests, pero habrá cambios. Ver el [CHANGELOG](CHANGELOG.md).

## Qué hace

- Calcula cuántos paquetes comprar de cada producto sin pasarse del presupuesto.
- Prepara un menú para los días y comidas que elijas, con la ración exacta de cada persona.
- Lee fotos de tickets y actualiza la despensa y los precios cuando confirmas cada línea.
- Respeta alergias, dietas y los aparatos de cocina que tienes.
- Incluye un chat que propone cambios y un servidor MCP para usarlo desde Claude, Gemini y otros asistentes.
- Admite otros supermercados mediante plugins.

<a id="es-start"></a>
## Inicio rápido

Hace falta [Docker](https://docs.docker.com/get-docker/) con Compose v2. El modo demo no necesita clave de IA ni una tienda real.

```bash
git clone https://github.com/Kenobiiii/Annona.git && cd Annona
```

```bash
cp .env.example .env
```

En `.env`, pon en `ANNONA_API_TOKEN` un secreto largo y aleatorio y descomenta `ANNONA_FAKE_LLM=1`. Este comando genera un secreto:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Arranca el servidor y carga la tienda de demostración:

```bash
docker compose up -d
```

```bash
docker compose exec api /app/.venv/bin/python -m annona_server.seed --demo-store
```

Comprueba que responde:

```bash
curl http://localhost:8000/health
```

Para crear el primer menú, abre <http://localhost:8000/docs>, pulsa Authorize, pega el token y llama, en este orden, a:

1. `PUT /api/v1/household` para fijar el presupuesto.
2. `POST /api/v1/profiles` para añadir una persona.
3. `POST /api/v1/plans` para generar el menú. Devuelve una tarea, que se consulta en `GET /api/v1/jobs/{id}`.
4. `GET /api/v1/plans/{id}` para leerlo.

Pararlo sin perder los datos:

```bash
docker compose down
```

Pararlo y borrar también la base de datos:

```bash
docker compose down --volumes
```

Para usarlo de verdad, quita `ANNONA_FAKE_LLM`, añade la clave de tu proveedor de IA y carga precios reales: [guía de instalación](docs/self-hosting.md). Para instalar la app de Android, mira [cómo generar el APK](docs/releasing.md) o ejecútala con [Expo Go](docs/app.md).

<a id="es-how"></a>
## Cómo funciona

```mermaid
flowchart TD
    A[App de Android] -->|REST con token| S[Servidor FastAPI]
    M[Clientes MCP] -->|stdio o HTTP| S
    S --> D[(SQLite)]
    S --> C[core: nutrición, optimizador, planificador]
    S --> P[providers: plugins de supermercados]
    S --> L[Proveedor de IA, a través de LiteLLM]
```

Todo el diseño parte de una regla: el código hace los cálculos y la IA solo se ocupa del lenguaje y las imágenes. Las calorías, el dinero y las cantidades son funciones normales con tests. El modelo clasifica productos, lee tickets, propone platos y escribe recetas, y sus respuestas se validan antes de usarlas.

Un menú semanal pasa por estos pasos:

1. El optimizador elige la compra más barata que cumple los objetivos, gastando primero la despensa.
2. El modelo recibe esos productos y propone un plato para cada comida.
3. El código reescala las cantidades para que cada día cuadre con la energía que necesita la persona.
4. Un programa lineal ajusta las raciones y se comprueban existencias, alergias y aparatos.
5. Si algo falla, el modelo tiene una oportunidad de corregirlo con la lista exacta de problemas. Si sigue fallando, el menú se rechaza y la app explica por qué.

`core/` no accede a la red, al disco ni a la base de datos, y por eso se puede probar por separado. Los datos se quedan en tu servidor, salvo lo que se envía al proveedor de IA que configures. No hay telemetría.

<a id="es-concepts"></a>
### Conceptos nuevos

**Programación entera mixta.** Es una forma de buscar la mejor solución cuando algunas variables solo pueden ser números enteros. No se pueden comprar 1,3 paquetes de arroz, pero sí comer 130 g de uno. Por eso cada producto tiene una variable entera (paquetes comprados) y otra real (cantidad consumida). Esta restricción las une: nadie come más de lo que hay en la despensa más lo que se compra.

```python
for i, cand in enumerate(cands):  # availability (always hard)
    self._row({con[i]: 1.0, i: -float(cand.pack_basis)}, -INF, float(cand.stock_basis))
```

Se resuelve con `scipy.optimize.milp`. Si no hay solución, un segundo modelo permite incumplir cada objetivo lo menos posible, y de ahí sale una explicación útil, como cuánto dinero falta.

**Ajuste biproporcional.** Los modelos escriben raciones caseras típicas y no hacen bien las cuentas. El código escala por turnos cada producto, para gastar lo previsto, y cada día, para llegar a la energía objetivo. Los platos y sus proporciones se mantienen, solo cambian las cantidades.

**Registro de herramientas y MCP.** MCP es un protocolo que permite a un asistente de IA usar herramientas externas. Las once herramientas se definen una sola vez y las comparten el servidor MCP y el chat de la app. Cada una completa una tarea entera, porque todas las definiciones se envían al modelo en cada turno.

**Cambios con confirmación.** En el chat, el modelo no puede modificar nada. Cuando pide usar una herramienta que escribe, el servidor guarda una propuesta pendiente, que solo se ejecuta cuando la persona pulsa Confirmar. Si el nombre de un producto llevara instrucciones ocultas, lo máximo que conseguiría es una propuesta que puedes rechazar.

**Evals.** Son pruebas que miden la calidad de las respuestas de un modelo con ejemplos ya resueltos. Al clasificar 87 productos reales, unas reglas simples aciertan el 20,7 %. El prompt elegido tuvo una media del 99,2 % en una tanda de tres ejecuciones y del 97,7 % en otra, y por eso una sola ejecución no basta para comparar prompts. El método y los resultados están en [evals](docs/evals.md).

## Estructura

```
core/        biblioteca de cálculo: dominio, nutrición, optimizador y planificador
providers/   plugins de supermercados (Open Prices, Mercadona) y una plantilla
server/      API REST, servidor MCP, chat, tickets, base de datos y migraciones
app/         app de Android
evals/       datos y resultados de las evaluaciones de IA
docs/        guías y documentación técnica
scripts/     pruebas de arranque, datos de prueba y exportación de la API
```

<a id="es-dev"></a>
## Desarrollo

Hacen falta [uv](https://docs.astral.sh/uv/), que instala Python 3.12, y Node.js LTS para la app.

```bash
uv sync
```

```bash
uv run ruff check . && uv run pytest
```

Para la app:

```bash
cd app && npm ci
```

```bash
npm run lint && npm run typecheck && npm test
```

<a id="es-docs"></a>
## Documentación

Las guías están en inglés.

| Tema | Guías |
|---|---|
| Uso | [Instalación](docs/self-hosting.md), [acceso remoto](docs/remote-access.md), [app](docs/app.md), [asistentes de IA](docs/mcp.md) |
| Diseño | [Arquitectura](docs/architecture.md), [modelo de datos](docs/data-model.md), [optimizador](docs/optimizer.md), [planificador](docs/planner.md), [nutrición](docs/nutrition.md) |
| Funciones | [Tickets](docs/receipts.md), [recetas](docs/recipes.md), [compra](docs/shopping.md), [chat](docs/chat.md), [evals](docs/evals.md) |
| Contribuir | [Añadir un supermercado](docs/adding-a-supermarket.md), [primeras tareas](docs/good-first-issues.md), [seguridad](docs/security.md) |

## Avisos

- No es consejo médico. Los objetivos y los menús son estimaciones. Consulta a un profesional antes de cambiar tu dieta, sobre todo si tienes una enfermedad, estás embarazada o has tenido trastornos alimentarios.
- El proyecto no está afiliado a ningún supermercado. Cumplir las condiciones de cada tienda cuyo plugin actives es responsabilidad tuya.
- El plugin de Mercadona viene desactivado. Mercadona no tiene API pública y su `robots.txt` no permite las rutas que usa el plugin. Para activarlo hay que aceptar un aviso, y nunca descarga el catálogo completo.
- Los precios y los valores nutricionales pueden estar desactualizados. Los estimados siempre se marcan.
- Los precios colaborativos vienen de [Open Prices](https://prices.openfoodfacts.org) (ODbL 1.0) y los datos nutricionales de ejemplo, de USDA FoodData Central (dominio público).

## Contribuir y licencia

Se aceptan contribuciones. Empieza por [CONTRIBUTING](CONTRIBUTING.md) (los commits necesitan firma DCO) y el [código de conducta](CODE_OF_CONDUCT.md).

Licencia: [AGPL-3.0-or-later](LICENSE). Si ofreces una versión modificada como servicio en red, tienes que poner su código a disposición de quienes la usen.

# RHOAI Feature Churn Tracker

Visualizes how Jira Features move between releases over time ("churn"), helping leadership see whether release scope is stabilizing or worsening.

## Tech Stack
- **Frontend:** Vue 3 (Composition API, `<script setup>`), Vite 6, Tailwind CSS 3
- **Charts:** ECharts + vue-echarts (tree-shaken imports from `echarts/core`)
- **Auth:** Firebase (Google OAuth, `@redhat.com` domain restriction)
- **Local backend:** Express.js on port 3001, JSON files in `data/`
- **Prod backend:** Lambda + API Gateway via AWS Amplify, S3 for storage, SSM for Jira token
- **Testing:** Vitest + @vue/test-utils, jsdom, TDD mandatory

## Development Workflow

### Test-Driven Development (TDD)
This project follows strict TDD practices:
1. Write tests BEFORE implementing functionality
2. Run tests to confirm they fail
3. Implement the minimum code to make tests pass
4. Refactor if needed, ensuring tests still pass

### Running Tests

```bash
npm run test        # Run once
npm run test:watch  # Watch mode during development
```

### Running the App

```bash
npm run dev:full    # Starts Vite (3000) + Express (3001)
```

### AWS CLI Commands

**IMPORTANT:** Always prepend AWS and Amplify CLI commands with `rh-aws-saml-login iaps-rhods-odh-dev --`

Examples:
```bash
rh-aws-saml-login iaps-rhods-odh-dev -- amplify push
rh-aws-saml-login iaps-rhods-odh-dev -- aws ssm get-parameter --name /feature-churn-tracker/dev/jira-token
```

## Project Structure
```
├── src/
│   ├── components/         # Vue components
│   ├── composables/        # Vue composables (useAuth.js, useChurnData.js)
│   ├── config/             # Configuration (firebase.js)
│   ├── services/           # API client (api.js)
│   ├── utils/              # Pure utility functions (versionSort, churnCalculator, stabilityCalculator)
│   ├── __tests__/          # Tests
│   ├── App.vue
│   └── main.js
├── server/
│   ├── dev-server.js       # Local Express server
│   └── storage.js          # Local JSON file storage
├── amplify/
│   └── backend/function/
│       ├── churnFetcher/   # Lambda: Fetch from Jira -> S3
│       └── churnReader/    # Lambda: Read from S3
```

## Custom Field Mapping
- `customfield_12313240` → "Team"
- `customfield_12320840` → "Release Type"
- `customfield_12319940` → "Target Release"

## Jira Configuration
- Host: `https://issues.redhat.com`
- Project: RHAISTRAT
- Issue type: Feature
- Token: Stored in AWS SSM Parameter Store at `/feature-churn-tracker/dev/jira-token`
- Issue URL pattern: `https://issues.redhat.com/browse/{KEY}`

## Version Ordering
Parse `rhoai-{major}.{minor}[.ea{N}]` into sortable tuples:
- `rhoai-3.3` → `[3, 3, Infinity]` (GA sorts after all EAs)
- `rhoai-3.4.ea1` → `[3, 4, 1]`

## Commit Messages
Use Conventional Commits format:
```
<type>(<scope>): <description>
```

Types: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`

## Styling
- Blue primary color theme
- Tailwind CSS utility classes

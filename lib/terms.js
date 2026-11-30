// lib/terms.js - Curated dictionary of professional terms with aliases, used by the job match and keyword aliases.
// Format: "Canonical|alias|alias". Categories keep the list readable and let the UI group results.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LinkSuite = root.LinkSuite || {}; root.LinkSuite.terms = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RAW = {
    language: [
      'JavaScript|JS|ECMAScript', 'TypeScript|TS', 'Python', 'Java', 'Kotlin', 'Swift', 'Objective-C', 'Go|Golang',
      'Rust', 'C', 'C++|cpp', 'C#|csharp', 'PHP', 'Ruby', 'Scala', 'Elixir', 'Erlang', 'Dart', 'R', 'Julia', 'Lua',
      'Perl', 'Haskell', 'Clojure', 'F#', 'Visual Basic|VB.NET', 'COBOL', 'Groovy', 'Solidity', 'Bash|Shell script|shell scripting',
      'PowerShell', 'SQL', 'PL/SQL', 'T-SQL', 'HTML|HTML5', 'CSS|CSS3', 'Sass|SCSS', 'Less', 'GraphQL', 'WebAssembly|Wasm', 'MATLAB', 'VBA',
    ],
    frontend: [
      'React|React.js|ReactJS', 'Next.js|NextJS', 'Vue.js|Vue|VueJS', 'Nuxt|Nuxt.js', 'Angular|AngularJS', 'Svelte|SvelteKit',
      'Astro|Astro.js', 'Remix', 'Solid.js|SolidJS', 'jQuery', 'Redux|Redux Toolkit', 'Zustand', 'MobX', 'RxJS', 'TanStack Query|React Query',
      'Tailwind CSS|Tailwind|TailwindCSS', 'Bootstrap', 'Material UI|MUI', 'Chakra UI', 'shadcn/ui|shadcn', 'Styled Components|styled-components',
      'Storybook', 'Webpack', 'Vite', 'Babel', 'ESLint', 'Prettier', 'Web Components', 'PWA|Progressive Web App', 'SSR|Server-Side Rendering',
      'Responsive Design|responsive', 'Accessibility|a11y|WCAG', 'Web Performance|Core Web Vitals', 'Three.js', 'D3.js|D3', 'Framer Motion',
    ],
    mobile: [
      'React Native', 'Expo', 'Flutter', 'SwiftUI', 'Jetpack Compose', 'Android', 'iOS', 'Xamarin', 'Ionic', 'Capacitor', 'Firebase',
    ],
    backend: [
      'Node.js|Node|NodeJS', 'Express|Express.js', 'NestJS|Nest.js', 'Fastify', 'Deno', 'Bun', 'Django', 'Flask', 'FastAPI', 'Spring|Spring Boot',
      'Quarkus', '.NET|dotnet|.NET Core|ASP.NET', 'Laravel', 'Symfony', 'Ruby on Rails|Rails', 'Phoenix', 'gRPC', 'REST|REST API|RESTful|REST APIs',
      'Microservices|microservice', 'Event-Driven|event driven architecture', 'Serverless', 'WebSockets|WebSocket', 'OAuth|OAuth2', 'OpenID Connect|OIDC',
      'JWT', 'APIs|API', 'OpenAPI|Swagger', 'Domain-Driven Design|DDD', 'Clean Architecture', 'Hexagonal Architecture', 'SOLID',
      'Design Patterns', 'Prisma', 'Drizzle|Drizzle ORM', 'TypeORM', 'Sequelize', 'Hibernate', 'Entity Framework', 'SQLAlchemy',
    ],
    data: [
      'PostgreSQL|Postgres', 'MySQL', 'MariaDB', 'SQL Server|MSSQL', 'Oracle', 'SQLite', 'MongoDB', 'Redis', 'Cassandra', 'DynamoDB',
      'Elasticsearch', 'OpenSearch', 'Neo4j', 'Firestore|Cloud Firestore', 'Supabase', 'Snowflake', 'BigQuery', 'Redshift', 'Databricks',
      'Apache Spark|Spark|PySpark', 'Hadoop', 'Kafka|Apache Kafka', 'RabbitMQ', 'Airflow|Apache Airflow', 'dbt', 'ETL|ELT', 'Data Warehouse',
      'Data Lake', 'Data Modeling', 'Data Engineering', 'Data Analysis|data analytics', 'Data Visualization', 'Power BI|PowerBI', 'Tableau', 'Looker',
      'Excel|Microsoft Excel', 'Google Sheets', 'Pandas', 'NumPy', 'Jupyter', 'Statistics|statistical analysis', 'A/B Testing|AB testing',
    ],
    ai: [
      'Machine Learning|ML', 'Deep Learning', 'Artificial Intelligence|AI', 'Generative AI|GenAI', 'LLM|LLMs|Large Language Models', 'NLP|Natural Language Processing',
      'Computer Vision', 'RAG|Retrieval-Augmented Generation', 'Prompt Engineering', 'AI Agents|agentic', 'LangChain', 'LlamaIndex', 'OpenAI',
      'Hugging Face', 'PyTorch', 'TensorFlow', 'scikit-learn|sklearn', 'Keras', 'MLOps', 'Vector Database|vector db', 'pgvector', 'Pinecone',
      'Embeddings', 'Fine-tuning|fine tuning', 'MCP|Model Context Protocol', 'Claude', 'Gemini',
    ],
    cloud: [
      'AWS|Amazon Web Services', 'Azure|Microsoft Azure', 'Google Cloud|GCP|Google Cloud Platform', 'Docker', 'Kubernetes|K8s', 'Helm',
      'Terraform', 'Ansible', 'Pulumi', 'CI/CD|CI CD|continuous integration', 'GitHub Actions', 'GitLab CI', 'Jenkins', 'Azure DevOps',
      'ArgoCD|Argo CD', 'DevOps', 'SRE|Site Reliability Engineering', 'Linux', 'Nginx', 'Traefik', 'Vercel', 'Netlify', 'Cloudflare',
      'AWS Lambda|Lambda', 'EC2', 'S3', 'ECS', 'EKS', 'CloudFormation', 'Observability', 'Prometheus', 'Grafana', 'Datadog', 'Sentry',
      'OpenTelemetry', 'Infrastructure as Code|IaC', 'Networking', 'Security|cybersecurity|information security', 'OWASP', 'IAM', 'Zero Trust',
    ],
    quality: [
      'Unit Testing|unit tests', 'Integration Testing', 'E2E Testing|end-to-end testing|e2e', 'TDD|Test-Driven Development', 'BDD', 'Jest',
      'Vitest', 'Mocha', 'Cypress', 'Playwright', 'Selenium', 'Testing Library|React Testing Library', 'pytest', 'JUnit', 'QA|Quality Assurance',
      'Test Automation|automated testing', 'Code Review', 'Git', 'GitHub', 'GitLab', 'Bitbucket',
    ],
    product: [
      'Agile|Agile Methodologies', 'Scrum', 'Kanban', 'Jira', 'Confluence', 'Notion', 'Trello', 'Product Management', 'Product Owner|PO',
      'Product Discovery', 'Roadmap|roadmapping', 'OKR|OKRs', 'KPI|KPIs', 'User Stories', 'Stakeholder Management|stakeholders', 'Project Management',
      'PMP', 'Lean', 'Six Sigma|Lean Six Sigma', 'Design Thinking', 'SaaS', 'B2B', 'B2C', 'Go-to-Market|GTM', 'Requirements Gathering',
    ],
    design: [
      'UX|User Experience|UX Design', 'UI|User Interface|UI Design', 'Figma', 'Sketch', 'Adobe XD', 'Photoshop|Adobe Photoshop',
      'Illustrator|Adobe Illustrator', 'After Effects', 'Premiere|Premiere Pro', 'Canva', 'Prototyping', 'Wireframing|wireframes', 'User Research',
      'Usability Testing', 'Design Systems|design system', 'Interaction Design', 'Visual Design', 'Motion Design', 'Branding', 'Typography',
    ],
    marketing: [
      'SEO|Search Engine Optimization', 'SEM', 'Google Ads', 'Meta Ads|Facebook Ads', 'Google Analytics|GA4', 'Google Tag Manager|GTM',
      'Content Marketing', 'Copywriting', 'Email Marketing', 'Marketing Automation', 'HubSpot', 'Salesforce', 'RD Station', 'CRM',
      'Growth Marketing|growth hacking', 'Performance Marketing', 'Social Media', 'Inbound Marketing', 'Brand Management', 'Market Research',
      'Conversion Rate Optimization|CRO', 'Lead Generation', 'Demand Generation',
    ],
    business: [
      'Sales|vendas', 'Business Development', 'Account Management', 'Customer Success', 'Customer Service|atendimento', 'Negotiation|negociacao',
      'Financial Analysis', 'Financial Modeling', 'Accounting|contabilidade', 'Budgeting|orcamento', 'Forecasting', 'FP&A', 'Auditing|auditoria',
      'Tax|tributario', 'Compliance', 'Risk Management', 'Procurement|compras', 'Supply Chain', 'Logistics|logistica', 'Operations Management',
      'ERP', 'SAP', 'Recruiting|recrutamento|recruitment', 'Talent Acquisition', 'People Management|gestao de pessoas', 'HR|Human Resources|RH',
      'Onboarding', 'Payroll', 'Training|treinamento', 'Business Intelligence|BI', 'Strategic Planning|planejamento estrategico', 'Consulting',
    ],
    soft: [
      'Leadership|lideranca', 'Communication|comunicacao', 'Teamwork|trabalho em equipe', 'Problem Solving|resolucao de problemas',
      'Critical Thinking', 'Mentoring|mentoria', 'Coaching', 'Collaboration|colaboracao', 'Adaptability', 'Time Management', 'Ownership',
      'Public Speaking', 'Presentation Skills|presentations', 'Decision Making', 'Conflict Resolution', 'Creativity', 'Attention to Detail',
      'Remote Work|remote-first|trabalho remoto', 'English|ingles', 'Spanish|espanhol', 'Portuguese|portugues', 'French|frances', 'German|alemao',
    ],
  };

  var list = [];
  var byKey = {};
  Object.keys(RAW).forEach(function (category) {
    RAW[category].forEach(function (line) {
      var parts = line.split('|');
      var entry = { name: parts[0], category: category, variants: parts };
      list.push(entry);
      byKey[parts[0].toLowerCase()] = entry;
    });
  });

  /** Variants for a user keyword: dictionary aliases when known, else the keyword itself. */
  function variantsFor(keyword) {
    var k = String(keyword || '').trim();
    if (!k) return [];
    var lower = k.toLowerCase();
    if (byKey[lower]) return byKey[lower].variants;
    for (var i = 0; i < list.length; i++) {
      if (list[i].variants.some(function (v) { return v.toLowerCase() === lower; })) return list[i].variants;
    }
    return [k];
  }

  // Short or everyday words that are only a skill when written the way the skill is written ("Go", "R", "Spring").
  var CASE_SENSITIVE = ('C R Go Less Lean Spring Express Expo Bun Remix Helm Phoenix Lambda Claude Gemini Notion Swift Rust Ruby Dart ' +
    'Julia Lua Elixir Sketch Canva Rails Deno Ionic Capacitor Oracle Spark Looker Tax Sales Training Security Excel Scala Groovy Perl').split(' ').reduce(function (acc, w) { acc[w] = true; return acc; }, {});

  return {
    list: list,
    categories: Object.keys(RAW),
    variantsFor: variantsFor,
    isCaseSensitive: function (variant) { return !!CASE_SENSITIVE[variant]; },
  };
});

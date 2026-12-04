/**
 * Skill dictionary used for both resume parsing and job analysis.
 *
 * - name:     canonical label shown in the UI
 * - category: where the skill goes in the candidate profile
 * - aliases:  lower-case spellings to look for in text (matched on word boundaries)
 * - family:   skills in the same family are treated as transferable (partial credit)
 */
export const SKILLS = [
  // Languages
  { name: 'JavaScript', category: 'languages', family: 'js', aliases: ['javascript', 'java script', 'es6', 'es6+', 'ecmascript', 'vanilla js'] },
  { name: 'TypeScript', category: 'languages', family: 'js', aliases: ['typescript', 'ts'] },
  { name: 'C#', category: 'languages', family: 'dotnet-lang', aliases: ['c#', 'c sharp', 'csharp'] },
  { name: 'Java', category: 'languages', family: 'jvm', aliases: ['java', 'core java', 'java 8', 'java 11', 'java 17'] },
  { name: 'Python', category: 'languages', family: 'python', aliases: ['python', 'python3'] },
  { name: 'Go', category: 'languages', family: 'go', aliases: ['golang'] },
  { name: 'Kotlin', category: 'languages', family: 'jvm', aliases: ['kotlin'] },
  { name: 'PHP', category: 'languages', family: 'php', aliases: ['php'] },
  { name: 'Ruby', category: 'languages', family: 'ruby', aliases: ['ruby'] },
  { name: 'C++', category: 'languages', family: 'cpp', aliases: ['c++', 'cpp'] },
  { name: 'Rust', category: 'languages', family: 'rust', aliases: ['rust'] },
  { name: 'Swift', category: 'languages', family: 'ios', aliases: ['swift', 'swiftui'] },
  { name: 'Scala', category: 'languages', family: 'jvm', aliases: ['scala'] },
  { name: 'HTML', category: 'frontend', family: 'markup', aliases: ['html', 'html5'] },
  { name: 'CSS', category: 'frontend', family: 'css', aliases: ['css', 'css3'] },
  { name: 'SQL', category: 'databases', family: 'sql', aliases: ['sql', 't-sql', 'tsql', 'pl/sql', 'plsql'] },

  // Frontend
  { name: 'React', category: 'frontend', family: 'spa', aliases: ['react', 'react.js', 'reactjs', 'react js', 'react hooks'] },
  { name: 'Redux', category: 'frontend', family: 'state', aliases: ['redux', 'redux toolkit', 'rtk', 'redux-saga', 'redux saga'] },
  { name: 'Next.js', category: 'frontend', family: 'spa', aliases: ['next.js', 'nextjs', 'next js'] },
  { name: 'Angular', category: 'frontend', family: 'spa', aliases: ['angular', 'angularjs', 'angular.js'] },
  { name: 'Vue.js', category: 'frontend', family: 'spa', aliases: ['vue', 'vue.js', 'vuejs', 'nuxt'] },
  { name: 'Svelte', category: 'frontend', family: 'spa', aliases: ['svelte', 'sveltekit'] },
  { name: 'Tailwind CSS', category: 'frontend', family: 'css', aliases: ['tailwind', 'tailwind css', 'tailwindcss'] },
  { name: 'Bootstrap', category: 'frontend', family: 'css', aliases: ['bootstrap'] },
  { name: 'Material UI', category: 'frontend', family: 'css', aliases: ['material ui', 'material-ui', 'mui'] },
  { name: 'SASS', category: 'frontend', family: 'css', aliases: ['sass', 'scss'] },
  { name: 'Vite', category: 'tools', family: 'bundler', aliases: ['vite'] },
  { name: 'Webpack', category: 'tools', family: 'bundler', aliases: ['webpack'] },
  { name: 'jQuery', category: 'frontend', family: 'dom', aliases: ['jquery'] },
  { name: 'React Native', category: 'frontend', family: 'mobile-x', aliases: ['react native', 'react-native'] },
  { name: 'Flutter', category: 'frontend', family: 'mobile-x', aliases: ['flutter', 'dart'] },
  { name: 'Responsive Design', category: 'frontend', family: 'ui', aliases: ['responsive design', 'responsive ui', 'responsive web'] },

  // Backend & frameworks
  { name: 'Node.js', category: 'backend', family: 'node', aliases: ['node', 'node.js', 'nodejs', 'node js'] },
  { name: 'Express.js', category: 'backend', family: 'node-fw', aliases: ['express.js', 'expressjs'] },
  { name: 'NestJS', category: 'backend', family: 'node-fw', aliases: ['nestjs', 'nest.js'] },
  { name: '.NET', category: 'backend', family: 'dotnet', aliases: ['.net', 'dotnet', 'dot net', '.net core', '.net framework', '.net 6', '.net 8', 'asp.net', 'asp.net core', 'asp.net mvc', 'asp .net', 'web api'] },
  { name: 'ASP.NET Core', category: 'backend', family: 'dotnet', aliases: ['asp.net core', 'asp.net core web api', 'asp .net core'] },
  { name: 'Entity Framework', category: 'backend', family: 'orm', aliases: ['entity framework', 'ef core'] },
  { name: 'Spring Boot', category: 'backend', family: 'jvm-fw', aliases: ['spring boot', 'springboot', 'spring', 'spring mvc'] },
  { name: 'Django', category: 'backend', family: 'py-fw', aliases: ['django'] },
  { name: 'Flask', category: 'backend', family: 'py-fw', aliases: ['flask'] },
  { name: 'FastAPI', category: 'backend', family: 'py-fw', aliases: ['fastapi'] },
  { name: 'Laravel', category: 'backend', family: 'php', aliases: ['laravel'] },
  { name: 'Ruby on Rails', category: 'backend', family: 'ruby', aliases: ['rails', 'ruby on rails'] },
  { name: 'REST APIs', category: 'backend', family: 'api', aliases: ['rest api', 'rest apis', 'restful', 'restful api', 'restful apis', 'restful services'] },
  { name: 'GraphQL', category: 'backend', family: 'api', aliases: ['graphql', 'apollo'] },
  { name: 'gRPC', category: 'backend', family: 'api', aliases: ['grpc'] },
  { name: 'Microservices', category: 'backend', family: 'arch', aliases: ['microservice', 'microservices', 'micro services', 'micro-services'] },
  { name: 'WebSockets', category: 'backend', family: 'realtime', aliases: ['websocket', 'websockets', 'socket.io', 'signalr'] },
  { name: 'JWT / RBAC Auth', category: 'backend', family: 'auth', aliases: ['rbac', 'role-based access control', 'role based access', 'jwt', 'oauth', 'oauth2', 'authentication'] },
  { name: 'Twilio', category: 'backend', family: 'comm', aliases: ['twilio'] },
  { name: 'Kafka', category: 'backend', family: 'queue', aliases: ['kafka'] },
  { name: 'RabbitMQ', category: 'backend', family: 'queue', aliases: ['rabbitmq'] },
  { name: 'Data Structures & Algorithms', category: 'practices', family: 'cs', aliases: ['data structures', 'algorithms', 'dsa'] },
  { name: 'OOP', category: 'practices', family: 'cs', aliases: ['oop', 'oops', 'object oriented', 'object-oriented'] },
  { name: 'System Design', category: 'practices', family: 'arch', aliases: ['system design', 'design patterns', 'solid principles'] },

  // Databases
  { name: 'MongoDB', category: 'databases', family: 'nosql', aliases: ['mongodb', 'mongo', 'mongoose', 'mongodb atlas'] },
  { name: 'PostgreSQL', category: 'databases', family: 'sql', aliases: ['postgresql', 'postgres', 'psql'] },
  { name: 'MySQL', category: 'databases', family: 'sql', aliases: ['mysql', 'mariadb'] },
  { name: 'Percona', category: 'databases', family: 'sql', aliases: ['percona'] },
  { name: 'SQL Server', category: 'databases', family: 'sql', aliases: ['sql server', 'mssql', 'ms sql', 'azure sql', 'azure sql database'] },
  { name: 'Oracle', category: 'databases', family: 'sql', aliases: ['oracle', 'oracle db'] },
  { name: 'Redis', category: 'databases', family: 'cache', aliases: ['redis'] },
  { name: 'Elasticsearch', category: 'databases', family: 'search', aliases: ['elasticsearch', 'elastic search', 'opensearch'] },
  { name: 'DynamoDB', category: 'databases', family: 'nosql', aliases: ['dynamodb'] },
  { name: 'Cassandra', category: 'databases', family: 'nosql', aliases: ['cassandra'] },
  { name: 'Firebase', category: 'databases', family: 'nosql', aliases: ['firebase', 'firestore'] },

  // Cloud
  { name: 'Microsoft Azure', category: 'cloud', family: 'cloud', aliases: ['azure', 'microsoft azure', 'azure app services', 'app services', 'blob storage', 'azure functions', 'azure devops'] },
  { name: 'AWS', category: 'cloud', family: 'cloud', aliases: ['aws', 'amazon web services', 'ec2', 'aws ec2', 's3', 'aws s3', 'lambda', 'aws lambda'] },
  { name: 'GCP', category: 'cloud', family: 'cloud', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
  { name: 'Vercel', category: 'cloud', family: 'paas', aliases: ['vercel'] },
  { name: 'Render', category: 'cloud', family: 'paas', aliases: ['render.com'] },

  // DevOps & tools
  { name: 'Docker', category: 'devops', family: 'containers', aliases: ['docker', 'containerization', 'containerise', 'containerize', 'containerised', 'containerized'] },
  { name: 'Kubernetes', category: 'devops', family: 'containers', aliases: ['kubernetes', 'k8s', 'aks', 'eks'] },
  { name: 'CI/CD', category: 'devops', family: 'cicd', aliases: ['ci/cd', 'ci cd', 'continuous integration', 'continuous delivery', 'continuous deployment', 'jenkins'] },
  { name: 'GitHub Actions', category: 'devops', family: 'cicd', aliases: ['github actions'] },
  { name: 'Terraform', category: 'devops', family: 'iac', aliases: ['terraform'] },
  { name: 'Linux', category: 'tools', family: 'os', aliases: ['linux', 'unix', 'bash', 'shell scripting'] },
  { name: 'Git', category: 'tools', family: 'vcs', aliases: ['git', 'github', 'gitlab', 'bitbucket', 'version control'] },
  { name: 'Jira', category: 'tools', family: 'pm', aliases: ['jira'] },
  { name: 'Postman', category: 'tools', family: 'api-tools', aliases: ['postman', 'swagger'] },
  { name: 'Agile / Scrum', category: 'practices', family: 'process', aliases: ['agile', 'scrum', 'kanban', 'sdlc'] },

  // Testing
  { name: 'Automated Testing', category: 'testing', family: 'testing', aliases: ['automated testing', 'unit testing', 'unit tests', 'integration testing', 'test automation', 'tdd'] },
  { name: 'Jest', category: 'testing', family: 'testing', aliases: ['jest', 'react testing library', 'vitest', 'mocha', 'chai'] },
  { name: 'xUnit / NUnit', category: 'testing', family: 'testing', aliases: ['xunit', 'nunit', 'mstest'] },
  { name: 'Cypress / Playwright', category: 'testing', family: 'testing', aliases: ['cypress', 'playwright', 'selenium'] },

  // AI tooling
  { name: 'AI-assisted Development', category: 'ai', family: 'ai-tools', aliases: ['claude code', 'claude', 'chatgpt', 'copilot', 'github copilot', 'prompt engineering', 'ai driven development', 'ai-native'] },
  { name: 'LLM / GenAI', category: 'ai', family: 'ai', aliases: ['llm', 'llms', 'genai', 'generative ai', 'langchain', 'openai', 'rag'] },
  { name: 'Machine Learning', category: 'ai', family: 'ml', aliases: ['machine learning', 'deep learning', 'tensorflow', 'pytorch', 'scikit-learn'] },

  // Mobile (for recognising jobs, not usually on this resume)
  { name: 'iOS', category: 'frontend', family: 'ios', aliases: ['ios', 'objective-c', 'xcode'] },
  { name: 'Android', category: 'frontend', family: 'android', aliases: ['android', 'jetpack compose'] },
];

/**
 * Families that are close enough to count as transferable experience,
 * e.g. React experience transfers to an Angular role, Azure to AWS.
 */
export const TRANSFERABLE_FAMILIES = {
  spa: ['spa'],
  'node-fw': ['node-fw', 'dotnet'],
  dotnet: ['dotnet', 'node-fw', 'jvm-fw'],
  'jvm-fw': ['dotnet', 'node-fw'],
  'py-fw': ['node-fw'],
  sql: ['sql'],
  nosql: ['nosql'],
  cloud: ['cloud'],
  containers: ['containers'],
  cicd: ['cicd'],
  testing: ['testing'],
  css: ['css'],
  state: ['state'],
  js: ['js'],
  api: ['api'],
  queue: ['queue'],
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// Pre-compile one regex per skill. Boundaries are "not a letter/digit" so that
// "java" does not match "javascript" and "c#" / ".net" / "node.js" still match.
const COMPILED = SKILLS.map((skill) => {
  const alternatives = [...new Set(skill.aliases)]
    .sort((a, b) => b.length - a.length)
    .map((a) => escapeRegex(a).replace(/\s+/g, '[\\s\\-]*'));
  const regex = new RegExp(`(?<![a-z0-9])(?:${alternatives.join('|')})(?![a-z0-9#+])`, 'i');
  return { ...skill, regex };
});

// Some aliases are too ambiguous on their own and need extra context.
const AMBIGUOUS = {
  TypeScript: /(?<![a-z0-9])(typescript|\bts\b(?=[\s,/]*(?:react|node|javascript|angular|next)))/i,
  'Express.js': /(?<![a-z0-9])express(?:\.js|js|\s+js)(?![a-z0-9])|node(?:\.js|js)?\s*(?:[\/,&+]|and)\s*express|(?<![a-z0-9])express\s*(?:[\/,&+]|and)\s*(?:node|mongo|react)/i,
  Go: /(?<![a-z0-9])golang(?![a-z0-9])|(?<![a-z0-9])go(?=\s*(?:lang|developer|engineer|programming|microservices))/i,
};

export const SKILL_BY_NAME = new Map(SKILLS.map((s) => [s.name, s]));

/** Returns canonical skill names found in the given text. */
export function detectSkills(text) {
  if (!text) return [];
  // Expand stack acronyms into their parts.
  const haystack = ` ${String(text).toLowerCase()} `
    .replace(/(?<![a-z0-9])mern(?![a-z0-9])/g, ' mern mongodb express.js react node.js ')
    .replace(/(?<![a-z0-9])mean\s+stack(?![a-z0-9])/g, ' mongodb express.js angular node.js ');
  const found = [];
  for (const skill of COMPILED) {
    const regex = AMBIGUOUS[skill.name] || skill.regex;
    if (regex.test(haystack)) found.push(skill.name);
  }
  // "ASP.NET Core" implies ".NET"; keep both but avoid reporting ".NET" twice.
  return [...new Set(found)];
}

export function categorizeSkills(skillNames) {
  const out = {
    languages: [], frontend: [], backend: [], frameworks: [], databases: [],
    cloud: [], devops: [], tools: [], practices: [], testing: [], ai: [],
  };
  const frameworkNames = new Set([
    'React', 'Next.js', 'Angular', 'Vue.js', 'Svelte', 'Redux', 'Express.js', 'NestJS', '.NET', 'ASP.NET Core',
    'Entity Framework', 'Spring Boot', 'Django', 'Flask', 'FastAPI', 'Laravel', 'Ruby on Rails', 'Tailwind CSS',
    'Bootstrap', 'Material UI', 'React Native', 'Flutter',
  ]);
  for (const name of skillNames) {
    const skill = SKILL_BY_NAME.get(name);
    if (!skill) continue;
    out[skill.category]?.push(name);
    if (frameworkNames.has(name)) out.frameworks.push(name);
  }
  return out;
}

export function isTransferable(jobSkillName, candidateSkillNames) {
  const jobSkill = SKILL_BY_NAME.get(jobSkillName);
  if (!jobSkill) return null;
  const families = TRANSFERABLE_FAMILIES[jobSkill.family];
  if (!families) return null;
  for (const name of candidateSkillNames) {
    const cand = SKILL_BY_NAME.get(name);
    if (cand && cand.name !== jobSkill.name && families.includes(cand.family)) return cand.name;
  }
  return null;
}

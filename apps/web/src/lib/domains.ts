/**
 * Engineering Domains Configuration
 * Defines all engineering domains with their metadata
 */

export interface DomainInfo {
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  technologies: string[];
}

export const Domains: Record<string, DomainInfo> = {
  frontend: {
    name: 'Frontend',
    slug: 'frontend',
    description: 'Build user interfaces with modern frontend frameworks',
    icon: '🎨',
    color: '#3b82f6', // blue-500
    technologies: ['React', 'TypeScript', 'CSS', 'Tailwind', 'Next.js', 'Vue', 'Svelte'],
  },
  backend: {
    name: 'Backend',
    slug: 'backend',
    description: 'Build scalable server-side applications and APIs',
    icon: '⚙️',
    color: '#8b5cf6', // violet-500
    technologies: ['Node.js', 'Python', 'Go', 'Rust', 'PostgreSQL', 'Redis', 'Docker'],
  },
  fullstack: {
    name: 'Fullstack',
    slug: 'fullstack',
    description: 'Build complete applications from frontend to backend',
    icon: '🔗',
    color: '#ec4899', // pink-500
    technologies: ['Next.js', 'React', 'TypeScript', 'PostgreSQL', 'Prisma', 'tRPC'],
  },
  database: {
    name: 'Database',
    slug: 'database',
    description: 'Design, optimize, and manage database systems',
    icon: '🗄️',
    color: '#f59e0b', // amber-500
    technologies: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'SQL', 'Prisma', 'Drizzle'],
  },
  devops: {
    name: 'DevOps',
    slug: 'devops',
    description: 'Automate deployment, scaling, and infrastructure',
    icon: '☁️',
    color: '#06b6d4', // cyan-500
    technologies: ['Docker', 'Kubernetes', 'AWS', 'GCP', 'Terraform', 'GitHub Actions', 'Linux'],
  },
  'data-engineering': {
    name: 'Data Engineering',
    slug: 'data-engineering',
    description: 'Build data pipelines and analytics platforms',
    icon: '📊',
    color: '#10b981', // emerald-500
    technologies: ['Python', 'SQL', 'Spark', 'Kafka', 'Airflow', 'dbt', 'Snowflake'],
  },
  'ai-ml': {
    name: 'AI/ML',
    slug: 'ai-ml',
    description: 'Build and deploy machine learning models',
    icon: '🤖',
    color: '#ef4444', // red-500
    technologies: ['Python', 'PyTorch', 'TensorFlow', 'Hugging Face', 'LangChain', 'OpenAI'],
  },
  'testing-qa': {
    name: 'Testing & QA',
    slug: 'testing-qa',
    description: 'Ensure software quality through testing strategies',
    icon: '✅',
    color: '#6366f1', // indigo-500
    technologies: ['Jest', 'Vitest', 'Playwright', 'Cypress', 'React Testing Library', 'MSW'],
  },
};

export const DomainList = Object.entries(Domains).map(([key, value]) => ({
  key,
  ...value,
}));

export function getDomain(key: string): DomainInfo | undefined {
  return Domains[key];
}

export function getDomainColor(key: string): string {
  return Domains[key]?.color || '#6b7280';
}

export function getDomainIcon(key: string): string {
  return Domains[key]?.icon || '📦';
}
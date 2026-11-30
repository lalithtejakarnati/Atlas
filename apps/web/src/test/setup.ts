import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

// Mock next/image
vi.mock('next/image', () => ({
  default: function MockNextImage({ src, alt, ...props }: { src: any; alt: string }) {
    return {
      __jsx: 'img',
      props: { src, alt, ...props }
    };
  },
}));

// Mock next/headers
const mockCookieStore = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({
    get: vi.fn((name: string) => mockCookieStore.get(name) ? { value: mockCookieStore.get(name) } : undefined),
    set: vi.fn((name: string, value: string) => mockCookieStore.set(name, value)),
    delete: vi.fn((name: string) => mockCookieStore.delete(name)),
    has: vi.fn((name: string) => mockCookieStore.has(name)),
    getAll: vi.fn(() => Array.from(mockCookieStore.entries()).map(([name, value]) => ({ name, value }))),
  })),
}));

// Mock react-hook-form
vi.mock('react-hook-form', () => ({
  useForm: () => ({
    register: vi.fn(),
    handleSubmit: vi.fn(),
    formState: { errors: {} },
    reset: vi.fn(),
    watch: vi.fn(),
    setValue: vi.fn(),
  }),
  FormProvider: ({ children }: { children: any }) => children,
}));

// Global test configuration
beforeEach(() => {
  vi.clearAllMocks();
  mockCookieStore.clear();
});

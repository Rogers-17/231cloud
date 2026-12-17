/**
 * Joins class names and lets later Tailwind classes win over earlier ones. shadcn/ui's own
 * `cn` package (MIT, a drop-in for clsx + tailwind-merge); components import it directly.
 */
export { cn } from 'cn';

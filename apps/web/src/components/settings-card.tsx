import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@231cloud/ui/components/card';
import type { ReactNode } from 'react';

/**
 * One setting per card, with a footer for the hint and the action: the settings layout of the
 * Vercel dashboard, composed from shadcn/ui's Card.
 */
export function SettingsCard({
  title,
  description,
  children,
  hint,
  action,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="gap-4 bg-background">
      <CardHeader>
        <CardTitle>
          <h2 className="text-base font-semibold">{title}</h2>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      {children ? <CardContent>{children}</CardContent> : null}
      {hint || action ? (
        <CardFooter className="min-h-14 justify-between gap-4 py-3">
          <div className="text-sm text-muted-foreground">{hint}</div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </CardFooter>
      ) : null}
    </Card>
  );
}

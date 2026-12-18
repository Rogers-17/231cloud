import { Alert, AlertDescription } from '@231cloud/ui/components/alert';
import { CircleAlertIcon } from 'lucide-react';
import type { FormProblem } from './form-fields';

/** The form-level error (rate limits, network, server problems), announced to screen readers. */
export function FormAlert({ problem }: { problem: FormProblem | null }) {
  if (!problem?.message) return null;
  return (
    <Alert variant="destructive" role="alert">
      <CircleAlertIcon />
      <AlertDescription>
        <p>{problem.message}</p>
        {problem.requestId ? (
          <p className="font-mono text-xs">Reference: {problem.requestId}</p>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

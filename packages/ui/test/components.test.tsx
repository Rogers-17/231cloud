import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Avatar, AvatarFallback } from '@231cloud/ui/components/avatar';
import { Badge } from '@231cloud/ui/components/badge';
import { Button } from '@231cloud/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@231cloud/ui/components/card';
import { Checkbox } from '@231cloud/ui/components/checkbox';
import { Field, FieldError, FieldLabel } from '@231cloud/ui/components/field';
import { Input } from '@231cloud/ui/components/input';
import { Logo, LogoMark } from '@231cloud/ui/components/logo';
import { Separator } from '@231cloud/ui/components/separator';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { STATUS_KINDS, StatusDot } from '@231cloud/ui/components/status-dot';
import { Switch } from '@231cloud/ui/components/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@231cloud/ui/components/tabs';
import { Textarea } from '@231cloud/ui/components/textarea';

describe('components render on the server', () => {
  it('button, badge, card, skeleton, separator, avatar', () => {
    const html = renderToString(
      <Card>
        <CardHeader>
          <CardTitle>Sample: Kollie&apos;s Cookshop</CardTitle>
        </CardHeader>
        <CardContent>
          <Button>Publish site</Button>
          <Badge variant="secondary">Free</Badge>
          <Skeleton className="h-4" />
          <Separator />
          <Avatar>
            <AvatarFallback>KC</AvatarFallback>
          </Avatar>
        </CardContent>
      </Card>,
    );
    expect(html).toContain('Publish site');
    expect(html).toContain('data-slot="card"');
    expect(html).toContain('KC');
  });

  it('form fields', () => {
    const html = renderToString(
      <Field data-invalid="true">
        <FieldLabel htmlFor="phone">Phone</FieldLabel>
        <Input id="phone" aria-invalid="true" />
        <Textarea />
        <Checkbox />
        <Switch />
        <FieldError>Enter a full number, like +231 77 000 0000.</FieldError>
      </Field>,
    );
    expect(html).toContain('Enter a full number');
    expect(html).toContain('for="phone"');
  });

  it('tabs', () => {
    const html = renderToString(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">Deployments</TabsTrigger>
        </TabsList>
        <TabsContent value="a">History</TabsContent>
      </Tabs>,
    );
    expect(html).toContain('Deployments');
  });
});

describe('written by us', () => {
  it('the logo shows the name as text and hides the mark from screen readers', () => {
    const html = renderToString(<Logo />);
    expect(html.replace(/<[^>]+>/g, '')).toBe('231Cloud');
    expect(renderToString(<LogoMark />)).toContain('aria-hidden="true"');
  });

  it.each(STATUS_KINDS)('the %s status dot always shows its label', (status) => {
    const html = renderToString(<StatusDot status={status} label="Label text" />);
    expect(html).toContain('Label text');
    expect(html).toContain(`data-status="${status}"`);
  });
});

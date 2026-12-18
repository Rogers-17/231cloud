'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@231cloud/ui/components/alert-dialog';
import { Avatar, AvatarFallback } from '@231cloud/ui/components/avatar';
import { Badge } from '@231cloud/ui/components/badge';
import { Button } from '@231cloud/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@231cloud/ui/components/card';
import { Checkbox } from '@231cloud/ui/components/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@231cloud/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@231cloud/ui/components/dropdown-menu';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@231cloud/ui/components/field';
import { Input } from '@231cloud/ui/components/input';
import { ScrollArea } from '@231cloud/ui/components/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@231cloud/ui/components/select';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { toast } from '@231cloud/ui/components/sonner';
import { STATUS_KINDS, StatusDot } from '@231cloud/ui/components/status-dot';
import { Switch } from '@231cloud/ui/components/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@231cloud/ui/components/tabs';
import { Textarea } from '@231cloud/ui/components/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@231cloud/ui/components/tooltip';
import { Loader2Icon, MoreHorizontalIcon, PlusIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';

const STATUS_LABEL = {
  live: 'Live',
  building: 'Building',
  failed: 'Failed',
  queued: 'Queued',
  draft: 'Draft',
} as const;

/** Labelled sample data (docs/CONVENTIONS.md: samples are marked as samples). */
const SAMPLE_PROJECTS = [
  { name: "Sample: Kollie's Cookshop", slug: 'kollies-cookshop', status: 'live' },
  { name: "Sample: Mamie's Tailoring", slug: 'mamies-tailoring', status: 'building' },
  { name: 'Sample: Monrovia Barbershop', slug: 'monrovia-barbershop', status: 'failed' },
] as const;

const PAYMENT_METHODS = [
  { value: 'mtn', label: 'MTN MoMo' },
  { value: 'orange', label: 'Orange Money' },
];

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** One of every component, in the look of whatever wraps it. */
export function Showcase() {
  const id = useId();
  return (
    <div className="grid gap-10">
      <Block title="Type scale (system font; Bricolage Grotesque for the wordmark and landing)">
        <div className="flex flex-col gap-2">
          <p className="text-3xl font-semibold tracking-tight">Your site is live</p>
          <p className="text-xl font-semibold tracking-tight">Projects</p>
          <p className="text-base">
            Paste your HTML, press Publish, and share the address on WhatsApp.
          </p>
          <p className="text-sm text-muted-foreground">
            Last published 17 Dec 2026, 3:45 PM (Monrovia time)
          </p>
          <p className="font-mono text-sm">kollies-cookshop.site.231cloud.online</p>
          <p className="text-sm">
            Read the <a href="#top">publishing guide</a> before your first site.
          </p>
        </div>
      </Block>

      <Block title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Publish site</Button>
          <Button variant="secondary">Preview</Button>
          <Button variant="outline">Export ZIP</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="destructive">Delete project</Button>
          <Button variant="link">View deployments</Button>
          <Button disabled>
            <Loader2Icon className="animate-spin" /> Publishing…
          </Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" variant="outline" aria-label="New project">
            <PlusIcon />
          </Button>
        </div>
      </Block>

      <Block title="Status and badges">
        <div className="flex flex-wrap items-center gap-6">
          {STATUS_KINDS.map((kind) => (
            <StatusDot key={kind} status={kind} label={STATUS_LABEL[kind]} />
          ))}
          <Badge>Pro</Badge>
          <Badge variant="secondary">Free</Badge>
          <Badge variant="outline">Custom domain</Badge>
          <Badge variant="destructive">Payment failed</Badge>
        </div>
      </Block>

      <Block title="Projects list (sample data)">
        <Card className="gap-0 py-0">
          {SAMPLE_PROJECTS.map((project) => (
            <div
              key={project.slug}
              className="flex items-center gap-4 border-b px-4 py-3 last:border-0"
            >
              <Avatar>
                <AvatarFallback>{project.name.slice(8, 10).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{project.name}</span>
                <span className="truncate font-mono text-xs text-muted-foreground">
                  {project.slug}.site.231cloud.online
                </span>
              </div>
              <StatusDot
                status={project.status}
                label={STATUS_LABEL[project.status]}
                className="hidden sm:inline-flex"
              />
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${project.name} menu`}
                    />
                  }
                >
                  <MoreHorizontalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>Open site</DropdownMenuItem>
                  <DropdownMenuItem>Copy address</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </Card>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              No sites yet. Paste some HTML or describe a site to get started.
            </p>
            <Button>
              <PlusIcon /> New project
            </Button>
          </CardContent>
        </Card>
      </Block>

      <Block title="Form fields">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Shown on your invoices and receipts.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
                <Input id={`${id}-name`} defaultValue="Sample: Kollie's Cookshop" />
              </Field>
              <Field data-invalid="true">
                <FieldLabel htmlFor={`${id}-phone`}>Phone</FieldLabel>
                <Input id={`${id}-phone`} defaultValue="0770 12" aria-invalid="true" />
                <FieldError>Enter a full number, like +231 77 000 0000.</FieldError>
              </Field>
              <Field>
                <FieldLabel>Pay with</FieldLabel>
                <Select items={PAYMENT_METHODS} defaultValue="mtn">
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>You pay in LRD: L$500 for 1 month.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-about`}>About your business</FieldLabel>
                <Textarea
                  id={`${id}-about`}
                  placeholder="We cook pepper soup and fufu on Broad Street."
                />
              </Field>
              <Field orientation="horizontal">
                <Checkbox id={`${id}-badge`} defaultChecked />
                <FieldLabel htmlFor={`${id}-badge`}>Show the free-site badge</FieldLabel>
              </Field>
              <Field orientation="horizontal">
                <Switch id={`${id}-email`} />
                <FieldLabel htmlFor={`${id}-email`}>
                  Email me when a deploy fails
                </FieldLabel>
              </Field>
            </FieldGroup>
          </CardContent>
          <CardFooter className="gap-2">
            <Button onClick={() => toast.success('Profile saved')}>Save</Button>
            <Button variant="ghost">Cancel</Button>
          </CardFooter>
        </Card>
      </Block>

      <Block title="Overlays and feedback">
        <div className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>
              Rename project
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rename project</DialogTitle>
                <DialogDescription>
                  The address stays the same: kollies-cookshop.site.231cloud.online
                </DialogDescription>
              </DialogHeader>
              <Input aria-label="Project name" defaultValue="Sample: Kollie's Cookshop" />
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <DialogClose render={<Button />}>Save</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              Delete project
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this project?</AlertDialogTitle>
                <AlertDialogDescription>
                  The site goes offline and its files are removed. You can&apos;t undo
                  this.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" />}>
              Hover me
            </TooltipTrigger>
            <TooltipContent>Copies the address to the clipboard</TooltipContent>
          </Tooltip>
          <Button variant="outline" onClick={() => toast('Address copied')}>
            Toast
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.error("Your payment didn't go through. No money was taken.")
            }
          >
            Error toast
          </Button>
        </div>
      </Block>

      <Block title="Tabs, loading and scrolling">
        <Tabs defaultValue="deployments">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="deployments">Deployments</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="text-sm text-muted-foreground">
            Overview of the project.
          </TabsContent>
          <TabsContent value="deployments">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-2/3" />
            </div>
          </TabsContent>
          <TabsContent value="settings" className="text-sm text-muted-foreground">
            Project settings.
          </TabsContent>
        </Tabs>
        <ScrollArea className="h-32 rounded-lg border">
          <ol className="p-4 font-mono text-xs">
            {Array.from({ length: 20 }, (_, i) => (
              <li key={i}>
                {`3:${String(10 + i).padStart(2, '0')} PM  uploaded file ${i + 1} of 20`}
              </li>
            ))}
          </ol>
        </ScrollArea>
      </Block>
    </div>
  );
}

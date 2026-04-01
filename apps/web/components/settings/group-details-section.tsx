'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { updateGroupDetails, toggleGroupActive } from '@/app/admin/settings/actions';

const TIMEZONES = [
  { label: 'UTC', value: 'UTC' },
  { label: 'Europe/Amsterdam', value: 'Europe/Amsterdam' },
  { label: 'Europe/London', value: 'Europe/London' },
  { label: 'Europe/Paris', value: 'Europe/Paris' },
  { label: 'Europe/Berlin', value: 'Europe/Berlin' },
  { label: 'America/New_York', value: 'America/New_York' },
  { label: 'America/Chicago', value: 'America/Chicago' },
  { label: 'America/Denver', value: 'America/Denver' },
  { label: 'America/Los_Angeles', value: 'America/Los_Angeles' },
  { label: 'Asia/Tokyo', value: 'Asia/Tokyo' },
  { label: 'Asia/Singapore', value: 'Asia/Singapore' },
  { label: 'Australia/Sydney', value: 'Australia/Sydney' },
];

const schema = z.object({
  name: z.string().min(1, 'Group name is required').max(100),
  timezone: z.string().min(1, 'Timezone is required'),
  dailyAllocation: z
    .number({ invalid_type_error: 'Must be a number' })
    .int()
    .min(1, 'Minimum 1')
    .max(100, 'Maximum 100'),
});

type FormValues = z.infer<typeof schema>;

interface GroupDetailsSectionProps {
  groupId: string;
  name: string;
  timezone: string;
  dailyAllocation: number;
  active: boolean;
}

export function GroupDetailsSection({
  groupId,
  name,
  timezone,
  dailyAllocation,
  active,
}: GroupDetailsSectionProps) {
  const [isActive, setIsActive] = useState(active);
  const [pendingActive, setPendingActive] = useState<boolean | null>(null);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name, timezone, dailyAllocation },
  });

  const selectedTimezone = watch('timezone');

  async function onSubmit(values: FormValues) {
    try {
      await updateGroupDetails(groupId, values);
      toast.success('Changes saved', {
        style: { background: '#F0FDF4', color: '#16A34A' },
      });
    } catch {
      toast.error("Changes couldn't be saved. Try again, or reload the page.");
    }
  }

  function handleActiveToggle(checked: boolean) {
    if (!checked) {
      // Deactivating: show confirmation dialog
      setPendingActive(false);
      setDeactivateOpen(true);
    } else {
      // Reactivating: no confirmation needed
      void handleToggleConfirm(true);
    }
  }

  async function handleToggleConfirm(value: boolean) {
    setDeactivateOpen(false);
    setTogglingActive(true);
    try {
      await toggleGroupActive(groupId, value);
      setIsActive(value);
      toast.success(value ? 'Group reactivated' : 'Group deactivated', {
        style: { background: '#F0FDF4', color: '#16A34A' },
      });
    } catch {
      toast.error("Changes couldn't be saved. Try again, or reload the page.");
    } finally {
      setTogglingActive(false);
      setPendingActive(null);
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>Group Details</CardTitle>
          <CardDescription>Edit your group name, timezone, and daily briq allocation.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pt-4">
            {/* Group name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="group-name">Group name</Label>
              <Input
                id="group-name"
                {...register('name')}
                placeholder="e.g. Engineering Team"
              />
              {errors.name && (
                <p className="text-xs" style={{ color: '#DC2626' }} aria-describedby="group-name">
                  {errors.name.message}
                </p>
              )}
            </div>

            {/* Timezone */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="timezone">Timezone</Label>
              <Select
                value={selectedTimezone}
                onValueChange={(val) => {
                  if (val !== null) setValue('timezone', val);
                }}
              >
                <SelectTrigger id="timezone" className="w-full">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.timezone && (
                <p className="text-xs" style={{ color: '#DC2626' }}>
                  {errors.timezone.message}
                </p>
              )}
            </div>

            {/* Daily allocation */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="daily-allocation">Daily allocation (briqs per person)</Label>
              <Input
                id="daily-allocation"
                type="number"
                min={1}
                max={100}
                {...register('dailyAllocation', { valueAsNumber: true })}
              />
              {errors.dailyAllocation && (
                <p className="text-xs" style={{ color: '#DC2626' }}>
                  {errors.dailyAllocation.message}
                </p>
              )}
            </div>

            {/* Active toggle */}
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">Group active</span>
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {isActive
                    ? 'Members can give and receive briqs.'
                    : 'Group is paused. Members cannot earn briqs.'}
                </span>
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={handleActiveToggle}
                disabled={togglingActive}
                aria-label={isActive ? 'Deactivate group' : 'Activate group'}
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              style={{ backgroundColor: 'var(--color-accent)', color: '#fff' }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Deactivate this group? */}
      <AlertDialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate this group?</AlertDialogTitle>
            <AlertDialogDescription>
              Members won&apos;t earn briqs until the group is reactivated. No data is deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setPendingActive(null); }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => { if (pendingActive !== null) handleToggleConfirm(pendingActive); }}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

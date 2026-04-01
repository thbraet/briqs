'use client';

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
import { updateSummaryConfig } from '@/app/admin/settings/actions';

const schema = z.object({
  summaryTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Must be HH:mm format')
    .optional()
    .or(z.literal('')),
  minSummaryThreshold: z
    .number({ invalid_type_error: 'Must be a number' })
    .int()
    .min(1, 'Minimum 1')
    .max(100, 'Maximum 100'),
  customEmoji: z.string().max(10).optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

interface SummarySectionProps {
  groupId: string;
  summaryTime: string | null;
  minSummaryThreshold: number;
  customEmoji: string | null;
}

export function SummarySection({
  groupId,
  summaryTime,
  minSummaryThreshold,
  customEmoji,
}: SummarySectionProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      summaryTime: summaryTime ?? '',
      minSummaryThreshold,
      customEmoji: customEmoji ?? '',
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      await updateSummaryConfig(groupId, {
        summaryTime: values.summaryTime || undefined,
        minSummaryThreshold: values.minSummaryThreshold,
        customEmoji: values.customEmoji || null,
      });
      toast.success('Changes saved', {
        style: { background: '#F0FDF4', color: '#16A34A' },
      });
    } catch {
      toast.error("Changes couldn't be saved. Try again, or reload the page.");
    }
  }

  return (
    <Card id="summary">
      <CardHeader className="border-b">
        <CardTitle>Summary Configuration</CardTitle>
        <CardDescription>
          Control when the daily community summary is posted and what it looks like.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pt-4">
          {/* Summary time */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="summary-time">Summary post time (HH:mm)</Label>
            <Input
              id="summary-time"
              type="time"
              {...register('summaryTime')}
              placeholder="09:00"
              className="w-40"
            />
            {errors.summaryTime && (
              <p className="text-xs" style={{ color: '#DC2626' }}>
                {errors.summaryTime.message}
              </p>
            )}
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Leave blank to disable automatic summaries.
            </p>
          </div>

          {/* Min threshold */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="min-threshold">Minimum briqs to post summary</Label>
            <Input
              id="min-threshold"
              type="number"
              min={1}
              max={100}
              {...register('minSummaryThreshold', { valueAsNumber: true })}
              className="w-24"
            />
            {errors.minSummaryThreshold && (
              <p className="text-xs" style={{ color: '#DC2626' }}>
                {errors.minSummaryThreshold.message}
              </p>
            )}
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Summary won&apos;t post if fewer than this many briqs were given that day.
            </p>
          </div>

          {/* Custom emoji */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="custom-emoji">Custom briq emoji</Label>
            <Input
              id="custom-emoji"
              {...register('customEmoji')}
              placeholder="e.g. ✨ or :star:"
              className="w-40"
            />
            {errors.customEmoji && (
              <p className="text-xs" style={{ color: '#DC2626' }}>
                {errors.customEmoji.message}
              </p>
            )}
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Used in community summaries and bot messages. Leave blank for default.
            </p>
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
  );
}

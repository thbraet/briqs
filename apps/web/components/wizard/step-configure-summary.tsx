'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { configureSummary } from '@/app/admin/wizard/actions';

const schema = z.object({
  summaryTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Must be in HH:mm format'),
  minSummaryThreshold: z.coerce.number().int().min(1, 'Must be at least 1'),
  customEmoji: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  groupId: string;
  onNext: () => void;
}

export default function StepConfigureSummary({ groupId, onNext }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      summaryTime: '17:00',
      minSummaryThreshold: 5,
      customEmoji: '',
    },
  });

  async function onSubmit(values: FormValues) {
    setIsSubmitting(true);
    setServerError(null);
    try {
      await configureSummary(groupId, {
        summaryTime: values.summaryTime,
        minSummaryThreshold: values.minSummaryThreshold,
        customEmoji: values.customEmoji || undefined,
      });
      onNext();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-1" style={{ color: '#1C1917' }}>
          Configure Summary
        </h2>
        <p className="text-sm" style={{ color: '#78716C' }}>
          Set when and how the daily community summary is delivered.
        </p>
      </div>

      {/* Summary Time */}
      <div className="space-y-1.5">
        <Label htmlFor="summaryTime" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Daily summary delivery time
        </Label>
        <Input
          id="summaryTime"
          type="time"
          {...register('summaryTime')}
          aria-invalid={!!errors.summaryTime}
        />
        {errors.summaryTime && (
          <p className="text-xs" style={{ color: '#DC2626' }}>
            {errors.summaryTime.message}
          </p>
        )}
      </div>

      {/* Min Threshold */}
      <div className="space-y-1.5">
        <Label htmlFor="minSummaryThreshold" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Minimum briqs for summary
        </Label>
        <Input
          id="minSummaryThreshold"
          type="number"
          min={1}
          {...register('minSummaryThreshold')}
          aria-invalid={!!errors.minSummaryThreshold}
        />
        <p className="text-xs" style={{ color: '#78716C' }}>
          If fewer briqs are given in a day, no summary is posted
        </p>
        {errors.minSummaryThreshold && (
          <p className="text-xs" style={{ color: '#DC2626' }}>
            {errors.minSummaryThreshold.message}
          </p>
        )}
      </div>

      {/* Custom Emoji */}
      <div className="space-y-1.5">
        <Label htmlFor="customEmoji" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Custom briq emoji <span style={{ color: '#78716C', fontWeight: 400 }}>(optional)</span>
        </Label>
        <Input
          id="customEmoji"
          type="text"
          placeholder="e.g., :star:"
          {...register('customEmoji')}
        />
        <p className="text-xs" style={{ color: '#78716C' }}>
          Leave blank to use the default brick emoji
        </p>
      </div>

      {serverError && (
        <p className="text-sm" style={{ color: '#DC2626' }}>
          {serverError}
        </p>
      )}

      <div className="pt-2">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full"
          style={{ backgroundColor: '#D97706', color: '#fff', border: 'none' }}
        >
          {isSubmitting ? 'Saving…' : 'Next: Review & Go Live'}
        </Button>
      </div>
    </form>
  );
}

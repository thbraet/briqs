'use client';

import { useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import StepCreateGroup from './step-create-group';
import StepAddUsers from './step-add-users';
import StepPickChannel from './step-pick-channel';
import StepConfigureSummary from './step-configure-summary';
import StepReview from './step-review';

const STEP_TITLES = [
  'Create Group',
  'Add Members',
  'Select Channel',
  'Set Summary Time',
  'Review & Go Live',
];

interface WizardShellProps {
  groupId: string | null;
  initialStep?: number;
}

export default function WizardShell({ groupId: initialGroupId, initialStep = 1 }: WizardShellProps) {
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [groupId, setGroupId] = useState<string | null>(initialGroupId);

  const totalSteps = 5;
  const progressValue = (currentStep / totalSteps) * 100;

  function goBack() {
    setCurrentStep((s) => Math.max(1, s - 1));
  }

  function goNext() {
    setCurrentStep((s) => Math.min(totalSteps, s + 1));
  }

  function handleGroupCreated(newGroupId: string) {
    setGroupId(newGroupId);
    goNext();
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-8">
      {/* Step indicator */}
      <div className="mb-6">
        <p className="text-sm font-semibold text-muted-foreground mb-1">
          Step {currentStep} of {totalSteps}: {STEP_TITLES[currentStep - 1]}
        </p>
        {/* Progress bar with amber fill per UI-SPEC */}
        <div className="w-full h-1 rounded-full" style={{ backgroundColor: '#E7E3DC' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressValue}%`,
              backgroundColor: '#D97706',
            }}
          />
        </div>
        {/* Hidden Progress component for accessibility */}
        <Progress
          value={progressValue}
          className="sr-only"
          aria-label={`Wizard progress: Step ${currentStep} of ${totalSteps}`}
        />
      </div>

      {/* Step content */}
      <div className="min-h-[400px]">
        {currentStep === 1 && (
          <StepCreateGroup onGroupCreated={handleGroupCreated} />
        )}
        {currentStep === 2 && groupId && (
          <StepAddUsers groupId={groupId} onNext={goNext} />
        )}
        {currentStep === 3 && groupId && (
          <StepPickChannel groupId={groupId} onNext={goNext} />
        )}
        {currentStep === 4 && groupId && (
          <StepConfigureSummary groupId={groupId} onNext={goNext} />
        )}
        {currentStep === 5 && groupId && (
          <StepReview groupId={groupId} />
        )}
      </div>

      {/* Navigation — only show Back button; each step manages its own Next */}
      {currentStep > 1 && currentStep < 5 && (
        <div className="mt-6 flex justify-start">
          <Button variant="outline" onClick={goBack}>
            Back
          </Button>
        </div>
      )}
    </div>
  );
}

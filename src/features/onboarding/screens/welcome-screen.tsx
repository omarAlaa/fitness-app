
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { useOnboarding } from "@/features/onboarding/onboarding-provider";

export function WelcomeScreen() {
  const flow = useOnboarding();

  const continueFlow = async () => {
    await flow.goToStep("goals");
  };

  return (
    <OnboardingFrame
      step="welcome"
      title="Let’s build a training plan for you"
      description="A few quick choices will help us tailor your workouts to your goals, experience, and training setup."
      continueLabel="Get started"
      onContinue={() => { void continueFlow(); }}
      busy={flow.isSaving}
      saving={flow.isSaving}
      saveError={flow.saveError}
      onRetrySave={() => { void flow.retrySave(); }}
    >
      <></>
    </OnboardingFrame>
  );
}


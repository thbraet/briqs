import { signIn } from '@/lib/auth';

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center" style={{ backgroundColor: 'var(--color-dominant)' }}>
      <div className="w-full max-w-sm rounded-lg border p-8 text-center" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-dominant)' }}>
        <h1 className="text-xl font-semibold mb-2" style={{ color: 'var(--color-text)' }}>Briq</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-muted)' }}>Appreciation that means something.</p>
        <form action={async () => { 'use server'; await signIn('microsoft-entra-id', { redirectTo: '/dashboard' }); }}>
          <button
            type="submit"
            className="w-full rounded-md px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            Sign in with Microsoft
          </button>
        </form>
      </div>
    </div>
  );
}

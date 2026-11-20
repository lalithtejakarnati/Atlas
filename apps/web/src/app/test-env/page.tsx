export default function TestEnvPage() {
  return (
    <div>
      <h1>Env Test</h1>
      <p>URL: {process.env.NEXT_PUBLIC_SUPABASE_URL}</p>
      <p>Key: {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.substring(0, 20)}...</p>
    </div>
  )
}

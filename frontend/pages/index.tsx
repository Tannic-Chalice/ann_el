// pages/index.tsx

import Dashboard from '@/components/dashboard' // Corrected path
import Head from 'next/head'

export default function Home() {
  return (
    <>
      <Head>
        <title>GNN Fraud Detection</title>
      </Head>
      <Dashboard />
    </>
  )
}
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Bell, Loader2, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AlertFormProps {
  monitorId: string
  currentPrice?: number
  currency?: string
  onSuccess?: () => void
  className?: string
}

export function AlertForm({
  monitorId,
  currentPrice,
  currency = 'INR',
  onSuccess,
  className,
}: AlertFormProps) {
  const [email, setEmail] = useState('')
  const [targetPrice, setTargetPrice] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`/api/monitors/${monitorId}/alerts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          targetPrice: parseFloat(targetPrice),
          currency,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to create alert')
      }

      setSuccess(true)
      setEmail('')
      setTargetPrice('')
      onSuccess?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create alert')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <Card className={cn('border-emerald-200 bg-emerald-50/50', className)}>
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-5 h-5" />
            <div>
              <div className="font-medium">Alert created</div>
              <div className="text-sm text-emerald-600">
                You&apos;ll receive an email when the price drops to your target.
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => setSuccess(false)}
          >
            Create another alert
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-4">
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="w-4 h-4" />
          Price Alert
        </CardTitle>
        <CardDescription>
          Get notified when the price drops to your target.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Target Price</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                {currency === 'INR' ? '₹' : currency}
              </span>
              <Input
                type="number"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                placeholder={currentPrice ? `Current: ${currentPrice.toLocaleString('en-IN')}` : 'Enter target price'}
                className="pl-8"
                min="1"
                step="1"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          {error && (
            <div className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 p-3 rounded-lg">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Creating alert...
              </>
            ) : (
              <>
                <Bell className="w-4 h-4 mr-2" />
                Create Price Alert
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
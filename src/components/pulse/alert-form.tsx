'use client'

import { useState } from 'react'
import { Bell, Loader2, CheckCircle2, X } from 'lucide-react'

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

  return (
    <div className={className}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {success ? (
        <div className="af-panel">
          <div className="af-success">
            <CheckCircle2 className="af-ok" />
            <div className="af-success-body">
              <div className="af-success-title">Alert created</div>
              <div className="af-success-sub">We&apos;ll email you when the price hits your target.</div>
            </div>
            <button className="af-dismiss" onClick={() => setSuccess(false)} aria-label="Dismiss">
              <X className="af-xs" />
            </button>
          </div>
        </div>
      ) : (
        <div className="af-panel">
          <div className="af-head">
            <span className="af-dot" />
            Price Alert
          </div>
          <div className="af-sub">Get notified the moment the price drops to your target.</div>
          <form onSubmit={handleSubmit} className="af-form">
            <div className="af-field">
              <label className="af-label">Target Price</label>
              <div className="af-input-wrap">
                <span className="af-sym">{currency === 'INR' ? '₹' : currency}</span>
                <input
                  type="number"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder={currentPrice ? `Current · ₹${currentPrice.toLocaleString('en-IN')}` : 'Enter target price'}
                  min="1"
                  step="1"
                  required
                />
              </div>
            </div>

            <div className="af-field">
              <label className="af-label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            {error && (
              <div className="af-error">
                <Bell className="af-xs" />
                {error}
              </div>
            )}

            <button type="submit" className="af-submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="af-xs af-spin" />
                  Creating alert...
                </>
              ) : (
                <>
                  <Bell className="af-xs" />
                  Create Price Alert
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

const CSS = `
.af-panel{
  background:rgba(10,10,12,0.62);
  border:1px solid rgba(255,255,255,0.1);
  border-radius:20px;
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  box-shadow:0 18px 50px -20px rgba(0,0,0,0.7);
  padding:clamp(16px,1.6vw,24px);
}
.af-head{
  display:flex;
  align-items:center;
  gap:10px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:clamp(13.5px,1vw,16px);
  color:#fff;
}
.af-dot{
  width:7px;height:7px;border-radius:50%;
  background:#ff3b3b;
  box-shadow:0 0 12px rgba(255,59,59,0.8);
}
.af-sub{
  font-size:clamp(11.5px,0.85vw,13px);
  color:rgba(255,255,255,0.5);
  margin:8px 0 clamp(14px,1.4vw,18px);
}
.af-form{display:flex;flex-direction:column;gap:clamp(12px,1.1vw,16px);}
.af-field{display:flex;flex-direction:column;gap:6px;}
.af-label{
  font-size:clamp(10.5px,0.78vw,12px);
  color:rgba(255,255,255,0.55);
  text-transform:uppercase;
  letter-spacing:.05em;
}
.af-input-wrap{position:relative;}
.af-sym{
  position:absolute;
  left:14px;
  top:50%;
  transform:translateY(-50%);
  color:rgba(255,255,255,0.45);
  font-size:14px;
}
.af-field input{
  width:100%;
  background:rgba(255,255,255,0.04);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:12px;
  color:#fff;
  font-family:var(--font-inter),'Inter',sans-serif;
  font-size:clamp(12.5px,0.9vw,14px);
  padding:clamp(10px,0.9vw,12px) 14px;
  outline:none;
  transition:border-color .3s, background .3s;
  box-sizing:border-box;
}
.af-input-wrap input{padding-left:34px;}
.af-field input::placeholder{color:rgba(255,255,255,0.3);}
.af-field input:focus{border-color:rgba(255,59,59,0.6);background:rgba(255,59,59,0.06);}
.af-error{
  display:flex;
  align-items:center;
  gap:8px;
  font-size:12px;
  color:#ff8a8a;
  background:rgba(255,59,59,0.1);
  border:1px solid rgba(255,59,59,0.3);
  border-radius:12px;
  padding:10px 14px;
}
.af-submit{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  background:#ff3b3b;
  color:#fff;
  border:none;
  border-radius:999px;
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-size:clamp(12px,0.85vw,14px);
  font-weight:600;
  letter-spacing:.3px;
  padding:clamp(10px,0.9vw,12px) clamp(16px,1.4vw,22px);
  cursor:pointer;
  box-shadow:0 0 22px rgba(255,59,59,0.35);
  transition:background .3s cubic-bezier(.22,1,.36,1), transform .2s, box-shadow .3s;
}
.af-submit:hover{background:#ff1a1a;box-shadow:0 0 30px rgba(255,59,59,0.5);transform:translateY(-1px);}
.af-submit:disabled{opacity:.6;cursor:default;transform:none;}
.af-success{
  display:flex;
  align-items:center;
  gap:12px;
}
.af-ok{width:26px;height:26px;color:#4ade80;flex:none;}
.af-success-body{flex:1;min-width:0;}
.af-success-title{
  font-family:var(--font-poppins),'Poppins',sans-serif;
  font-weight:600;
  font-size:14px;
  color:#fff;
}
.af-success-sub{font-size:12px;color:rgba(255,255,255,0.55);margin-top:3px;}
.af-dismiss{
  flex:none;
  display:flex;
  align-items:center;
  justify-content:center;
  width:30px;height:30px;
  background:rgba(255,255,255,0.06);
  border:1px solid rgba(255,255,255,0.12);
  border-radius:50%;
  color:rgba(255,255,255,0.6);
  cursor:pointer;
  transition:background .3s, border-color .3s, color .3s;
}
.af-dismiss:hover{background:rgba(255,59,59,0.12);border-color:rgba(255,59,59,0.5);color:#fff;}
.af-xs{width:14px;height:14px;}
.af-spin{animation:af-rotate 0.8s linear infinite;}
@keyframes af-rotate{to{transform:rotate(360deg);}}
`
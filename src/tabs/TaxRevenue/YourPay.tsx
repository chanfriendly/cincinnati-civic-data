/** What the City's income tax comes to on pay the visitor types in. Nothing typed here is kept or sent. */

import { useState } from 'react';

const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;

export default function YourPay({ rate, start }: { rate: number; start: number }) {
  const [text, setText] = useState(start.toLocaleString('en-US'));
  const pay = Number(text.replace(/[^\d.]/g, ''));
  const known = Number.isFinite(pay) && pay >= 1000 && pay < 1e9, tax = (pay * rate) / 100;
  return (
    <div className="your-pay">
      <label htmlFor="your-pay" className="label">Type what you make from work in a year</label>
      <div className="your-pay-box">
        <span aria-hidden="true">$</span>
        <input id="your-pay" type="text" inputMode="numeric" autoComplete="off" maxLength={13} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <p className="your-pay-says" role="status">
        {known ? <>The City’s {rate}% comes to <b>{usd(tax)} a year</b>, or about {usd(tax / 12)} a month.</> : 'Type a yearly amount, such as 40,000.'}
      </p>
    </div>
  );
}

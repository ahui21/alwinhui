"use client";

import { useState, type FormEvent } from "react";

export function EmailSignup() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Stub: replace with ConvertKit/Buttondown endpoint via env var
    // e.g., fetch(process.env.NEXT_PUBLIC_NEWSLETTER_ENDPOINT, { method: 'POST', body: JSON.stringify({ email }) })
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <p className="text-sage text-sm mt-6">
        Thanks — you&rsquo;ll hear from me.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8">
      <p className="text-muted text-sm mb-3">
        Get occasional updates from the walks.
      </p>
      <div className="flex gap-3 max-w-md">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="flex-1 px-4 py-2.5 bg-cream-dark border border-rule rounded-sm text-sm text-charcoal placeholder:text-muted-light focus:outline-none focus:ring-2 focus:ring-terracotta focus:ring-offset-1 focus:ring-offset-cream"
        />
        <button
          type="submit"
          className="px-5 py-2.5 bg-terracotta text-white text-sm font-medium rounded-sm transition-colors hover:bg-terracotta-hover"
        >
          Subscribe
        </button>
      </div>
    </form>
  );
}

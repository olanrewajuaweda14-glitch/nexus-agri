export function How() {
  return (
    <section className="px-4 py-2" aria-labelledby="how">
      <h2 id="how" className="text-heading">
        How this is worked out
      </h2>
      <div className="mt-3 max-w-[62ch] space-y-3 text-ink-2">
        <p>
          <strong className="text-ink">Your last price</strong> is what you've spent, less what you've been paid, shared over the birds you have left. It's rounded up to the next ₦50.
        </p>
        <p>
          <strong className="text-ink">Next week's price</strong> is today's offer plus a week of feed shared over the same birds. Birds also gain weight in that week, which is one reason a buyer may pay more. Your last price plays no part in it.
        </p>
        <p>
          <strong className="text-ink">What it leaves out.</strong> Your own work, unless you add it under everything else. It treats every bird as the same size, and it can't know next week's price.
        </p>
      </div>
    </section>
  );
}

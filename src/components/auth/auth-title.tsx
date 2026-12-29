/** Greets whoever signs in or registers. */
export const AuthTitle = ({
  children,
  text,
}: {
  children: string;
  text: string;
}) => (
  <div className="mb-8 text-center text-balance [--step:1]">
    <h1 className="font-title text-[clamp(2.375rem,2rem+1.8vw,3rem)] leading-[1.05] tracking-tight">
      {children}
    </h1>
    <p className="mt-3 text-muted-foreground">{text}</p>
  </div>
);

export default function AtCoderContestLink({ stage, children }) {
  if (!stage.url) return children;

  return (
    <a
      className="participant-contest-link"
      href={stage.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}

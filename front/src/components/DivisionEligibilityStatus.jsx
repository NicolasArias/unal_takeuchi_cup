export default function DivisionEligibilityStatus({ eligibility, isLoading }) {
  let message;
  let isEligible;

  if (!eligibility) {
    message = isLoading
      ? 'Consultando inscripciones registradas...'
      : 'No se pudo consultar el estado de esta división.';
  } else {
    isEligible = eligibility.eligible;
    message = isEligible
      ? `Mínimo alcanzado: ${eligibility.participantCount} personas inscritas.`
      : `Inscripciones abiertas: hay ${eligibility.participantCount} de ${eligibility.minimumParticipants} personas inscritas. La división podrá abrirse al alcanzar el mínimo.`;
  }

  return (
    <p
      className="division-eligibility-status"
      data-eligible={isEligible === undefined ? undefined : String(isEligible)}
      role="status"
    >
      {message}
    </p>
  );
}

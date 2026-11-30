const subject = "GoEast coverage request";
const body = "I'd like GoEast to support this arrival location:\r\n\r\nCity: \r\nAirport name or code (if known): ";

export default function ArrivalCoverageLink({ className }: { className?: string }) {
  return (
    <a className={className} href={`mailto:help@goeast.ai?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
      Request a city or airport
    </a>
  );
}

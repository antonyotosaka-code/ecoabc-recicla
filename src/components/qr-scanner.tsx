import { Scanner } from "@yudiel/react-qr-scanner";

export default function QrScanner({
  onText,
  onError,
}: {
  onText: (text: string) => void;
  onError: () => void;
}) {
  return (
    <Scanner
      onScan={(codes) => {
        const value = codes[0]?.rawValue;
        if (value) onText(value);
      }}
      onError={onError}
      constraints={{ facingMode: "environment" }}
      sound={false}
    />
  );
}

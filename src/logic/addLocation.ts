// The Add a location button explains what is still missing.
export function addLocationButton(name: string, address: string) {
  if (!name.trim()) return { label: 'Enter a name to continue', ready: false };
  if (!address.trim()) return { label: 'Enter the address to continue', ready: false };
  return { label: `Add ${name.trim()}`, ready: true };
}

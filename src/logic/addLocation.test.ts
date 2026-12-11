import { addLocationButton } from './addLocation';

it('asks for the name first', () => {
  expect(addLocationButton(' ', '1 Main St')).toEqual({
    label: 'Enter a name to continue',
    ready: false,
  });
});

it('asks for the address when there is only a name', () => {
  expect(addLocationButton('Pasadena', '  ')).toEqual({
    label: 'Enter the address to continue',
    ready: false,
  });
});

it('names the location when both are filled in', () => {
  expect(addLocationButton(' Pasadena ', '1 Main St')).toEqual({
    label: 'Add Pasadena',
    ready: true,
  });
});

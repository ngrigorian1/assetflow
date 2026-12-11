import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button } from './Button';

it('renders its label as a button', async () => {
  await render(<Button label="Send report" onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Send report' })).toBeTruthy();
});

it('calls onPress', async () => {
  const onPress = jest.fn();
  await render(<Button label="Send report" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('does nothing when disabled', async () => {
  const onPress = jest.fn();
  await render(<Button label="Send report" onPress={onPress} disabled />);
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).not.toHaveBeenCalled();
});

it.each(['primary', 'secondary'] as const)('is at least 44 points high (%s)', async (variant) => {
  await render(<Button label="Go" onPress={() => {}} variant={variant} />);
  const style = StyleSheet.flatten(screen.getByRole('button').props.style);
  expect(style.minHeight).toBeGreaterThanOrEqual(44);
});

// "Companies we have used": what you thought of each one (SPEC 15.11). Admin only.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { FaceIcon } from '@/components/FaceIcon';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { listCompanyHistory } from '@/data/repairs';
import { pastCompanies, type PastCompany } from '@/logic/pastCompanies';
import { FACES } from '@/logic/providers';
import { useProfile } from '@/session/SessionProvider';
import { colors, space, target, type } from '@/theme/tokens';

/** Badge behind the face: Awful red, Not great amber, Okay grey, Good light teal, Great teal. */
const BADGES = [colors.red600, colors.amber100, colors.slate200, colors.mint100, colors.teal];

export default function PastCompanies() {
  const back = useBack();
  const profile = useProfile();
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['pastCompanies', profile.id],
    enabled: profile.role === 'admin',
    queryFn: async () => pastCompanies(await listCompanyHistory()),
  });

  if (profile.role !== 'admin') return null;
  const count = query.data?.length;

  return (
    <Screen
      header={
        <Header
          title="Companies we have used"
          subtitle={
            count === undefined
              ? undefined
              : `${count} ${count === 1 ? 'company' : 'companies'} · what you thought`
          }
          onBack={back}
        />
      }
    >
      <QueryState query={query}>
        {(companies) => (
          <>
            {companies.map((company) => (
              <CompanyRow
                key={company.id}
                company={company}
                open={openId === company.id}
                onToggle={() => setOpenId(openId === company.id ? null : company.id)}
              />
            ))}
            <Text style={styles.note}>
              Your ratings show next to each company when you ask for quotes. Rate a visit from the
              freezer page after a repair.
            </Text>
          </>
        )}
      </QueryState>
    </Screen>
  );
}

type RowProps = { company: PastCompany; open: boolean; onToggle: () => void };

function CompanyRow({ company, open, onToggle }: RowProps) {
  const face = company.review?.face ?? null;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={styles.row}
      >
        <View
          style={[
            styles.badge,
            { backgroundColor: face === null ? colors.slate100 : BADGES[face] },
          ]}
        >
          {face === null ? null : (
            <FaceIcon face={face} color={face === 0 ? colors.white : colors.ink} size={24} />
          )}
        </View>
        <View style={styles.text}>
          <Text style={styles.name}>{company.name}</Text>
          <Text style={styles.note}>{company.line}</Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.rating}>{face === null ? 'Not rated' : FACES[face]}</Text>
          <Text style={styles.toggle}>{open ? 'Hide' : 'Show'}</Text>
        </View>
      </Pressable>
      {open ? (
        <View style={styles.details}>
          <Part label="What you wrote">
            {company.review?.note ?? 'No note yet. You can rate them after their next visit.'}
          </Part>
          <Part label="Worked on">{company.workedOn}</Part>
          <Part label="Contact">{[company.email, company.phone].filter(Boolean).join('\n')}</Part>
        </View>
      ) : null}
    </Card>
  );
}

function Part({ label, children }: { label: string; children: string }) {
  return (
    <View style={styles.part}>
      <Text style={styles.note}>{label}</Text>
      <Text style={styles.value}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.lg,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  right: { alignItems: 'flex-end' },
  name: { ...type.body, color: colors.ink },
  rating: { ...type.small, color: colors.ink },
  toggle: { ...type.small, color: colors.tealDark },
  note: { ...type.small, color: colors.slate500 },
  details: { borderTopWidth: 1, borderTopColor: colors.slate200, padding: space.lg, gap: space.md },
  part: { gap: space.xs },
  value: { ...type.body, color: colors.ink },
});

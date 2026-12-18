import { Checkbox } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchBanks } from '../library/api.js';

const fetchOwnBanks = () => fetchBanks();

interface Props {
  banks: readonly { id: string; name: string }[];
  chosen: readonly string[];
  onToggle(id: string): void;
}

/** A checkbox per bank, checked when chosen (study setup and invitations, M43). */
export function BankChecks({ banks, chosen, onToggle }: Props) {
  return (
    <>
      {banks.map((bank) => (
        <Checkbox
          key={bank.id}
          label={bank.name}
          checked={chosen.includes(bank.id)}
          onChange={() => onToggle(bank.id)}
        />
      ))}
    </>
  );
}

/** The account's own banks to choose from, for an invitation or a round (M43, M45). */
export function OwnBankChecks(props: { chosen: readonly string[]; onChange(ids: string[]): void }) {
  const banks = useQuery(fetchOwnBanks).state;
  const toggle = (id: string) =>
    props.onChange(
      props.chosen.includes(id) ? props.chosen.filter((b) => b !== id) : [...props.chosen, id],
    );
  const list = banks.status === 'ready' ? banks.data.banks : [];
  return <BankChecks banks={list} chosen={props.chosen} onToggle={toggle} />;
}

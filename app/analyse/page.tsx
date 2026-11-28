import { redirect } from 'next/navigation';

// De wachtlijst-analyse is verhuisd naar een beveiligde beheerpagina.
export default function AnalysePage() {
  redirect('/admin/wachtlijst');
}

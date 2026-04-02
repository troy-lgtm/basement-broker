export interface FMCSACarrierData {
  dot_number: string;
  legal_name: string;
  dba_name: string | null;
  operating_status: string;
  entity_type: string;
  physical_address: string;
  phone: string | null;
  mc_number: string | null;
  insurance_bipd: number | null;
  insurance_cargo: number | null;
  insurance_bond: number | null;
  out_of_service: boolean;
  verified: boolean;
}

export async function lookupCarrierByDOT(dotNumber: string, webKey?: string): Promise<FMCSACarrierData | null> {
  try {
    const cleanDot = dotNumber.replace(/\D/g, '');
    if (!cleanDot || cleanDot.length < 4) return null;

    // Try FMCSA QC API with web key
    const key = webKey || process.env.FMCSA_WEB_KEY || '';
    if (!key) {
      // No API key — return a stub so the UI still shows the DOT was entered
      return {
        dot_number: cleanDot,
        legal_name: `DOT ${cleanDot} (FMCSA key not configured)`,
        dba_name: null,
        operating_status: 'Unknown — configure FMCSA web key in settings',
        entity_type: 'Unknown',
        physical_address: '',
        phone: null,
        mc_number: null,
        insurance_bipd: null,
        insurance_cargo: null,
        insurance_bond: null,
        out_of_service: false,
        verified: false,
      };
    }

    const res = await fetch(
      `https://mobile.fmcsa.dot.gov/qc/services/carriers/${cleanDot}?webKey=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(10000) }
    );

    if (!res.ok) return null;

    const data = await res.json();
    const carrier = data?.content?.carrier;
    if (!carrier) return null;

    const physicalAddress = [
      carrier.phyStreet,
      carrier.phyCity,
      carrier.phyState,
      carrier.phyZipcode,
    ].filter(Boolean).join(', ');

    return {
      dot_number: String(carrier.dotNumber || cleanDot),
      legal_name: carrier.legalName || '',
      dba_name: carrier.dbaName || null,
      operating_status: carrier.allowedToOperate === 'Y' ? 'Authorized' : (carrier.bipdInsuranceOnFile === 'Y' ? 'Active' : 'Not Authorized'),
      entity_type: carrier.carrierOperation?.carrierOperationDesc || 'Unknown',
      physical_address: physicalAddress,
      phone: carrier.phoneNumber || null,
      mc_number: carrier.mcNumber ? `MC-${carrier.mcNumber}` : null,
      insurance_bipd: carrier.bipdInsuranceRequired ? parseInt(carrier.bipdInsuranceRequired) : null,
      insurance_cargo: carrier.cargoInsuranceRequired ? parseInt(carrier.cargoInsuranceRequired) : null,
      insurance_bond: carrier.bondInsuranceRequired ? parseInt(carrier.bondInsuranceRequired) : null,
      out_of_service: carrier.oosDate ? true : false,
      verified: true,
    };
  } catch {
    return null;
  }
}

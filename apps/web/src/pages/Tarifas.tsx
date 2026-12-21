import { useEffect, useState } from 'react';
import { ServiceList } from '../components/ServiceList';
import { loadServices, type Service } from '../lib/services';
import { useToast } from '../lib/toast';

export function Tarifas() {
  const toast = useToast();
  const [services, setServices] = useState<Service[] | null>(null);
  useEffect(() => { loadServices().then(setServices, (e: Error) => toast(e.message, 'error')); }, [toast]);
  return (
    <>
      <h1 className="h1">Servicios y precios</h1>
      <p className="lead">Lo que haces y lo que cobras. Solo tú lo ves aquí; en Cobros los agregas a una factura con un toque.</p>
      {services ? <ServiceList services={services} onChange={setServices} startEditing /> : <div className="skeleton" />}
    </>
  );
}

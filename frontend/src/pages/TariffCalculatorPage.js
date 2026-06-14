import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { calculateTariff } from '../api/classify';

function TariffCalculatorPage() {
    const [form, setForm] = useState({
        hs_code: '',
        origin_code: '',
        currency: 'EUR',
        value: '',
        quantity: '',
        shipping_cost: '',
        insurance_cost: '',
    });
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.hs_code || !form.origin_code || !form.value || !form.quantity) {
            toast.warning('Completeaza codul, tara, valoarea si cantitatea.');
            return;
        }
        setLoading(true);
        setResult(null);
        try {
            const payload = {
                hs_code: form.hs_code.trim(),
                origin_code: form.origin_code.trim().toUpperCase(),
                currency: form.currency,
                value: parseFloat(form.value),
                quantity: parseFloat(form.quantity),
                shipping_cost: parseFloat(form.shipping_cost) || 0,
                insurance_cost: parseFloat(form.insurance_cost) || 0,
            };
            const data = await calculateTariff(payload);
            setResult(data);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Eroare la calcul.');
        } finally {
            setLoading(false);
        }
    };

    const inputStyle = {
        width: '100%', padding: '0.6rem', fontSize: '1rem',
        border: '1px solid #ccc', borderRadius: '6px', fontFamily: 'inherit'
    };
    const labelStyle = { display: 'block', marginBottom: '0.3rem', fontWeight: 500, color: '#444' };

    return (
        <div style={{ padding: '2rem', maxWidth: '700px' }}>
            <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>
                Calculator taxe import
            </h1>
            <p style={{ color: '#666', marginBottom: '1.5rem' }}>
                Estimeaza taxa vamala si TVA pe baza codului TARIC si tarii de origine.
            </p>

            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                        <label style={labelStyle}>Cod TARIC</label>
                        <input style={inputStyle} name="hs_code" value={form.hs_code}
                            onChange={handleChange} placeholder="ex: 22021000" />
                    </div>
                    <div>
                        <label style={labelStyle}>Tara origine (ISO)</label>
                        <input style={inputStyle} name="origin_code" value={form.origin_code}
                            onChange={handleChange} placeholder="ex: UA" maxLength={3} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem' }}>
                    <div>
                        <label style={labelStyle}>Valoare per unitate</label>
                        <input style={inputStyle} type="number" step="0.01"
                            name="value" value={form.value} onChange={handleChange} placeholder="ex: 2.00" />
                    </div>
                    <div>
                        <label style={labelStyle}>Moneda</label>
                        <select style={inputStyle} name="currency" value={form.currency} onChange={handleChange}>
                            <option value="EUR">EUR</option>
                            <option value="USD">USD</option>
                            <option value="RON">RON</option>
                        </select>
                    </div>
                    <div>
                        <label style={labelStyle}>Cantitate (buc / kg / litri / m³)</label>
                        <input style={inputStyle} type="number" step="0.01"
                            name="quantity" value={form.quantity} onChange={handleChange} placeholder="ex: 3500" />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                        <label style={labelStyle}>Transport (in moneda)</label>
                        <input style={inputStyle} type="number" step="0.01"
                            name="shipping_cost" value={form.shipping_cost} onChange={handleChange} placeholder="ex: 0" />
                    </div>
                    <div>
                        <label style={labelStyle}>Asigurare (in moneda)</label>
                        <input style={inputStyle} type="number" step="0.01"
                            name="insurance_cost" value={form.insurance_cost} onChange={handleChange} placeholder="ex: 0" />
                    </div>
                </div>

                <button type="submit" disabled={loading}
                    style={{
                        padding: '0.75rem 1.5rem', fontSize: '1rem',
                        background: loading ? '#aaa' : '#1976d2',
                        color: 'white', border: 'none', borderRadius: '6px',
                        cursor: loading ? 'wait' : 'pointer', justifySelf: 'start'
                    }}>
                    {loading ? 'Calculez...' : 'Calculeaza'}
                </button>
            </form>

            {result && <ResultPanel result={result} />}
        </div>
    );
}

function ResultPanel({ result }) {
    if (result.error) {
        return <div style={{ marginTop: '2rem', padding: '1rem', background: '#fdecea',
            border: '1px solid #f5c2c0', borderRadius: '6px', color: '#a02622' }}>
            {result.error}
        </div>;
    }

    if (result.warning) {
        return <div style={{ marginTop: '2rem', padding: '1.25rem', background: '#fff8e1',
            border: '1px solid #ffe082', borderRadius: '6px' }}>
            <strong>{result.warning}</strong>
            <p style={{ margin: '0.5rem 0' }}>TARIC: <code>{result.taric_duty_text}</code></p>
            <p style={{ margin: '0.5rem 0 0', color: '#666' }}>{result.advice}</p>
        </div>;
    }

    const fmt = (n) => Number(n).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const row = { display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0' };

    return (
        <div style={{ marginTop: '2rem', padding: '1.5rem', background: '#f7f9fc',
            border: '1px solid #e0e0e0', borderRadius: '8px' }}>
            <p style={{ marginTop: 0, color: '#666' }}>
                Cod <strong>{result.hs_code}</strong>
                {result.matched_code && result.matched_code !== result.hs_code &&
                    <span> (rata mostenita de la <strong>{result.matched_code}</strong>)</span>}
                {' · '}{result.origin_rule}
                {result.rate_date && <span> · curs BNR {result.rate_date}: <strong>{result.exchange_rate}</strong></span>}
            </p>

            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Taxe catre stat</h2>
            <div style={row}><span>Taxa vamala ({result.duty_rate_used}%)</span><span>{fmt(result.duty)} RON</span></div>
            <div style={row}><span>TVA ({result.vat_rate}%)</span><span>{fmt(result.vat)} RON</span></div>
            <div style={{ ...row, fontWeight: 'bold', borderTop: '1px solid #ddd', marginTop: '0.5rem' }}>
                <span>Total taxe</span><span>{fmt(result.total_taxes)} RON</span>
            </div>

            <h2 style={{ fontSize: '1.25rem', marginTop: '1.5rem', marginBottom: '0.5rem' }}>Cost total adus in RO</h2>
            <div style={row}><span>Valoare marfa + transport + asigurare (CIF)</span><span>{fmt(result.goods_value_ron)} RON</span></div>
            <div style={row}><span>Taxe</span><span>{fmt(result.total_taxes)} RON</span></div>
            <div style={{ ...row, fontWeight: 'bold', fontSize: '1.1rem', borderTop: '1px solid #ddd', marginTop: '0.5rem' }}>
                <span>Cost total</span><span>{fmt(result.landed_cost)} RON</span>
            </div>

            {result.excise_warning && (
                <div style={{ marginTop: '1.25rem', padding: '0.75rem 1rem', background: '#fff8e1',
                    border: '1px solid #ffe082', borderRadius: '6px', fontSize: '0.9rem' }}>
                    <strong>Atentie — accize separate:</strong> {result.excise_warning}.
                    Calculul de mai sus include doar duty + TVA. Pentru taxa totala reala
                    este necesara o analiza separata (accizele depind de gradul alcoolic,
                    volum, tip produs).
                </div>
            )}
        </div>
    );
}

export default TariffCalculatorPage;

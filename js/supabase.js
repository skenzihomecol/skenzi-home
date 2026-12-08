/* ==========================================
   SKENZI HOME — CONEXIÓN SUPABASE
   PROYECTO UNIFICADO
   ========================================== */

"use strict";

const SKENZI_SUPABASE_URL =
    "https://xjqoforlmxmpykjynlsm.supabase.co";

const SKENZI_SUPABASE_KEY =
    "sb_publishable_ovZCy27ft6esmpYC2PSLSQ_AOpFH0Zv";

if (!window.supabase) {
    console.error("No se pudo cargar Supabase.");
} else {
    const clienteSupabase = window.supabase.createClient(
        SKENZI_SUPABASE_URL,
        SKENZI_SUPABASE_KEY
    );

    window.skenziDB = window.skenziDB || clienteSupabase;
    window.skenziAdminDB = window.skenziAdminDB || clienteSupabase;

    console.log("Conexión de Supabase preparada.");
}

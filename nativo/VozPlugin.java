package uy.biblianarrada.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * La voz del narrador: usa el lector de texto de Android con voces que funcionan sin internet.
 * Todo el capítulo se entrega de una vez, así sigue leyendo con la pantalla apagada.
 */
@CapacitorPlugin(name = "Voz", permissions = { @Permission(alias = "avisos", strings = { "android.permission.POST_NOTIFICATIONS" }) })
public class VozPlugin extends Plugin implements AudioManager.OnAudioFocusChangeListener {

    private static VozPlugin actual = null;

    private TextToSpeech tts = null;
    private boolean iniciada = false;
    private boolean fallo = false;
    private final List<PluginCall> esperando = new ArrayList<>();
    private volatile String ultimo = "";
    private Object pedidoAudio = null;

    @Override
    public void load() {
        actual = this;
        arrancar();
    }

    private void arrancar() {
        iniciada = false;
        fallo = false;
        tts = new TextToSpeech(getContext(), estado -> getActivity().runOnUiThread(() -> {
            iniciada = estado == TextToSpeech.SUCCESS;
            fallo = !iniciada;
            if (iniciada) preparar();
            List<PluginCall> l = new ArrayList<>(esperando);
            esperando.clear();
            for (PluginCall c : l) atender(c);
        }));
    }

    private void preparar() {
        tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {
                avisar("empieza", id);
            }

            @Override
            public void onDone(String id) {
                avisar("terminado", id);
                if (id != null && id.equals(ultimo)) soltar();
            }

            @Override
            public void onError(String id) {
                avisar("falla", id);
            }

            @Override
            public void onError(String id, int codigo) {
                avisar("falla", id);
            }
        });
    }

    private void avisar(String evento, String id) {
        JSObject o = new JSObject();
        o.put("id", id == null ? "" : id);
        notifyListeners(evento, o);
    }

    /** Las llamadas que llegan antes de que la voz esté lista se responden después */
    private void cuandoEste(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (iniciada || fallo) atender(call);
            else esperando.add(call);
        });
    }

    private void atender(PluginCall call) {
        try {
            String m = call.getMethodName();
            if ("hablar".equals(m)) decir(call);
            else if ("voces".equals(m)) listar(call);
            else responderEstado(call);
        } catch (Throwable t) {
            call.reject("La voz del teléfono no respondió: " + t.getMessage());
        }
    }

    @PluginMethod
    public void estado(PluginCall call) {
        cuandoEste(call);
    }

    @PluginMethod
    public void voces(PluginCall call) {
        cuandoEste(call);
    }

    @PluginMethod
    public void hablar(PluginCall call) {
        cuandoEste(call);
    }

    private void responderEstado(PluginCall call) {
        JSObject r = new JSObject();
        r.put("lista", iniciada);
        r.put("espanol", iniciada && (!espanolas().isEmpty() || tts.isLanguageAvailable(new Locale("es")) >= TextToSpeech.LANG_AVAILABLE));
        call.resolve(r);
    }

    /** Voces en español que ya están en el teléfono y no necesitan internet */
    private List<Voice> espanolas() {
        List<Voice> l = new ArrayList<>();
        Set<Voice> todas = null;
        try {
            todas = tts.getVoices();
        } catch (Throwable t) {
            // algunos motores no informan sus voces
        }
        if (todas == null) return l;
        for (Voice v : todas) {
            Set<String> f = v.getFeatures() == null ? new HashSet<>() : v.getFeatures();
            if (v.getLocale() != null && "es".equals(v.getLocale().getLanguage()) && !v.isNetworkConnectionRequired() && !f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) l.add(v);
        }
        l.sort((a, b) -> a.getName().compareTo(b.getName()));
        return l;
    }

    private void listar(PluginCall call) {
        JSArray a = new JSArray();
        if (iniciada) {
            for (Voice v : espanolas()) {
                JSObject o = new JSObject();
                o.put("id", v.getName());
                o.put("idioma", "es-" + v.getLocale().getCountry());
                o.put("nombre", "");
                a.put(o);
            }
        }
        JSObject r = new JSObject();
        r.put("voces", a);
        call.resolve(r);
    }

    /** Elige la voz pedida; si no hay, una del país del teléfono o de América; si no, cualquiera en español */
    private boolean elegirVoz(String id) {
        List<Voice> l = espanolas();
        for (Voice v : l) if (v.getName().equals(id)) return tts.setVoice(v) == TextToSpeech.SUCCESS;
        for (String pais : new String[] { Locale.getDefault().getCountry(), "US", "MX", "ES" }) {
            for (Voice v : l) if (v.getLocale().getCountry().equals(pais)) return tts.setVoice(v) == TextToSpeech.SUCCESS;
        }
        if (!l.isEmpty()) return tts.setVoice(l.get(0)) == TextToSpeech.SUCCESS;
        return tts.setLanguage(new Locale("es", "US")) >= TextToSpeech.LANG_AVAILABLE || tts.setLanguage(new Locale("es", "ES")) >= TextToSpeech.LANG_AVAILABLE;
    }

    private void decir(PluginCall call) throws Exception {
        if (!iniciada) {
            call.reject("El teléfono no tiene un lector de texto activado.");
            return;
        }
        boolean agregar = Boolean.TRUE.equals(call.getBoolean("agregar", false));
        JSArray l = call.getArray("textos");
        if (l == null || l.length() == 0) {
            call.resolve();
            return;
        }
        if (!agregar) {
            tts.stop();
            if (!elegirVoz(call.getString("voz", ""))) {
                call.reject("Falta la voz en español. Instalala desde Ajustes.");
                return;
            }
            tts.setSpeechRate(call.getFloat("velocidad", 1f));
            tts.setPitch(call.getFloat("tono", 1f));
            if (!tomarAudio()) {
                call.reject("Otra app está usando el sonido.");
                return;
            }
        }
        ultimo = l.getJSONObject(l.length() - 1).getString("id");
        NarradorServicio.mostrar(getContext(), call.getString("titulo", ""));
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.getJSONObject(i);
            int r = tts.speak(o.getString("texto"), i == 0 && !agregar ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, new Bundle(), o.getString("id"));
            if (r != TextToSpeech.SUCCESS) {
                tts.stop();
                soltar();
                arrancar();   // el motor de voz se cerró: se vuelve a conectar para el próximo intento
                call.reject("La voz del teléfono se había cerrado. Tocá otra vez para escuchar.");
                return;
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void parar(PluginCall call) {
        ultimo = "";
        if (tts != null && iniciada) tts.stop();
        soltar();
        call.resolve();
    }

    /** Una llamada, otra app con sonido o el botón de la notificación detienen la lectura */
    static void interrumpir() {
        VozPlugin p = actual;
        if (p == null) return;
        p.ultimo = "";
        if (p.tts != null && p.iniciada) p.tts.stop();
        p.soltar();
        p.notifyListeners("interrumpido", new JSObject());
    }

    @Override
    public void onAudioFocusChange(int cambio) {
        if (cambio == AudioManager.AUDIOFOCUS_LOSS || cambio == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) interrumpir();
    }

    private AudioManager audio() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    @SuppressWarnings("deprecation")
    private boolean tomarAudio() {
        int r;
        if (Build.VERSION.SDK_INT >= 26) {
            if (pedidoAudio == null) {
                pedidoAudio = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setOnAudioFocusChangeListener(this)
                    .build();
            }
            r = audio().requestAudioFocus((AudioFocusRequest) pedidoAudio);
        } else {
            r = audio().requestAudioFocus(this, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }
        return r == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    @SuppressWarnings("deprecation")
    private void soltar() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                if (pedidoAudio != null) audio().abandonAudioFocusRequest((AudioFocusRequest) pedidoAudio);
            } else {
                audio().abandonAudioFocus(this);
            }
        } catch (Throwable t) {
            // nada
        }
        NarradorServicio.quitar(getContext());
    }

    /* ---------- Instalar la voz, permiso de avisos, micrófono y compartir ---------- */

    @PluginMethod
    public void instalarVoz(PluginCall call) {
        String[] acciones = { TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA, "com.android.settings.TTS_SETTINGS" };
        for (String a : acciones) {
            try {
                getActivity().startActivity(new Intent(a));
                call.resolve();
                return;
            } catch (Throwable t) {
                // se prueba la siguiente
            }
        }
        call.reject("Buscá en los ajustes del teléfono: Salida de texto a voz.");
    }

    @PluginMethod
    public void pedirAvisos(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("avisos") == PermissionState.GRANTED) call.resolve();
        else requestPermissionForAlias("avisos", call, "trasAvisos");
    }

    @PermissionCallback
    private void trasAvisos(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void escuchar(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-419");
        i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Decí una cita, por ejemplo: Salmo 23");
        try {
            startActivityForResult(call, i, "trasEscuchar");
        } catch (Throwable t) {
            call.reject("Este teléfono no tiene reconocimiento de voz. Podés escribir la cita.");
        }
    }

    @ActivityCallback
    private void trasEscuchar(PluginCall call, ActivityResult res) {
        if (call == null) return;
        String texto = "";
        if (res.getResultCode() == Activity.RESULT_OK && res.getData() != null) {
            ArrayList<String> l = res.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (l != null && !l.isEmpty()) texto = l.get(0);
        }
        JSObject r = new JSObject();
        r.put("texto", texto);
        call.resolve(r);
    }

    @PluginMethod
    public void compartir(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, call.getString("texto", ""));
        getActivity().startActivity(Intent.createChooser(i, "Compartir versículo"));
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        soltar();
        if (actual == this) actual = null;
    }
}

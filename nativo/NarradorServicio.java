package uy.biblianarrada.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** Mantiene la lectura en marcha con la pantalla apagada y muestra una notificación con el botón Detener. */
public class NarradorServicio extends Service {

    private static final String CANAL = "narrador";
    private static final String DETENER = "detener";
    private static final String CERRAR = "cerrar";
    private static volatile boolean activo = false;
    private PowerManager.WakeLock despierto = null;

    static void mostrar(Context c, String titulo) {
        try {
            Intent i = new Intent(c, NarradorServicio.class).putExtra("titulo", titulo);
            if (Build.VERSION.SDK_INT >= 26 && !activo) c.startForegroundService(i);
            else c.startService(i);
            activo = true;
        } catch (Throwable t) {
            // sin servicio la voz funciona igual mientras la app está abierta
        }
    }

    /** Se cierra con un pedido, nunca de golpe: Android exige que el servicio llegue a mostrarse antes */
    static void quitar(Context c) {
        if (!activo) return;
        activo = false;
        try {
            c.startService(new Intent(c, NarradorServicio.class).setAction(CERRAR));
        } catch (Throwable t) {
            c.stopService(new Intent(c, NarradorServicio.class));
        }
    }

    @Override
    public int onStartCommand(Intent it, int flags, int id) {
        String accion = it == null ? CERRAR : it.getAction();
        String titulo = it == null ? null : it.getStringExtra("titulo");
        if (accion == null || CERRAR.equals(accion)) {
            try {
                Notification n = aviso(titulo == null || titulo.isEmpty() ? "Biblia narrada" : titulo);
                if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                else startForeground(1, n);
            } catch (Throwable t) {
                // nada
            }
        }
        if (DETENER.equals(accion)) {
            VozPlugin.interrumpir();
            return START_NOT_STICKY;
        }
        if (CERRAR.equals(accion)) {
            stopSelf(id);
            return START_NOT_STICKY;
        }
        if (despierto == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            despierto = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "biblia:narrador");
            despierto.setReferenceCounted(false);
        }
        despierto.acquire(3 * 60 * 60 * 1000L);
        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    private Notification aviso(String titulo) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager m = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            m.createNotificationChannel(new NotificationChannel(CANAL, "Narrador", NotificationManager.IMPORTANCE_LOW));
        }
        PendingIntent abrir = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent parar = PendingIntent.getService(this, 1, new Intent(this, NarradorServicio.class).setAction(DETENER), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CANAL) : new Notification.Builder(this);
        return b.setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(titulo)
            .setContentText("Leyendo en voz alta")
            .setContentIntent(abrir)
            .setOngoing(true)
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_pause, "Detener", parar).build())
            .build();
    }

    /** Si se cierra la app desde "recientes", el narrador también se detiene */
    @Override
    public void onTaskRemoved(Intent raiz) {
        VozPlugin.interrumpir();
        stopSelf();
    }

    @Override
    public void onDestroy() {
        activo = false;
        if (despierto != null && despierto.isHeld()) despierto.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}

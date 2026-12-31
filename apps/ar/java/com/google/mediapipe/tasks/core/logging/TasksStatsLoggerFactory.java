package com.google.mediapipe.tasks.core.logging;

import android.content.Context;

/** Stands in for MediaPipe's own class of this name, which reports to Google how often and how fast it is used. Here nothing is reported. apps/ar/build.sh leaves the original out. */
public final class TasksStatsLoggerFactory {
    public static TasksStatsLogger create(Context context, String task, String mode) { return TasksStatsDummyLogger.create(context, task, mode); }
}

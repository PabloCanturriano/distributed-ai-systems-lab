/* Tests the upstream history-window rule with a contiguous output buffer.
 * Build-time regression only; never installed in application images. */
#include <stdio.h>
#include <string.h>
#include "zstd.h"
#include "zstd_decompress_internal.h"

int main(void) {
    char history[2048];
    ZSTD_DCtx* context = ZSTD_createDCtx();
    if (!context) return 2;
    memset(history, 0, sizeof(history));
    context->prefixStart = history + 512;
    context->previousDstEnd = history + 896;
    context->virtualStart = history;
    context->decodedSize = 2048;
    context->fParams.windowSize = 512;
    context->isFrameDecompression = 1;
    ZSTD_checkContinuity(context, history + 896, 32);
    if (context->virtualStart != history + 384) {
        fputs("stale_external_history\n", stderr);
        ZSTD_freeDCtx(context);
        return 1;
    }
    context->previousDstEnd = history + 1152;
    ZSTD_checkContinuity(context, history + 1152, 32);
    if (context->virtualStart != context->prefixStart) return 3;
    ZSTD_freeDCtx(context);
    puts("zstd_window_regression_passed");
    return 0;
}

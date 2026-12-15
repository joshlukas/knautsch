#include <emscripten/bind.h>
#include <emscripten/val.h>

#include <cmath>
#include <vector>

#include <jxl/color_encoding.h>
#include <jxl/encode.h>
#include <jxl/encode_cxx.h>
#ifdef __EMSCRIPTEN_PTHREADS__
#include <jxl/thread_parallel_runner.h>
#include <jxl/thread_parallel_runner_cxx.h>
#endif

using namespace emscripten;


struct JXLOptions {
  int effort;
  float quality;
  bool progressive;
  int epf;
  bool lossyPalette;
  size_t decodingSpeedTier;
  float photonNoiseIso;
  bool lossyModular;
};

#define RETURN_NULL_IF(expression) \
  if (expression) {                \
    return val::null();            \
  }

#define SET_OPTION(option, value) \
  RETURN_NULL_IF(JxlEncoderFrameSettingsSetOption(settings, option, value) != JXL_ENC_SUCCESS)

val encode(std::string image, int width, int height, JXLOptions options) {
  auto encoder = JxlEncoderMake(nullptr);
  RETURN_NULL_IF(encoder == nullptr);

#ifdef __EMSCRIPTEN_PTHREADS__
  auto runner = JxlThreadParallelRunnerMake(
      nullptr, JxlThreadParallelRunnerDefaultNumWorkerThreads());
  RETURN_NULL_IF(JxlEncoderSetParallelRunner(encoder.get(), JxlThreadParallelRunner,
                                             runner.get()) != JXL_ENC_SUCCESS);
#endif

  float quality = options.quality;
  // As before: quality 100 is lossless, and both lossless and "lossy modular"
  // use the modular mode instead of VarDCT.
  bool lossless = quality == 100;
  bool modular = options.lossyModular || lossless;

  JxlBasicInfo info;
  JxlEncoderInitBasicInfo(&info);
  info.xsize = width;
  info.ysize = height;
  info.bits_per_sample = 8;
  info.exponent_bits_per_sample = 0;
  info.num_color_channels = 3;
  info.num_extra_channels = 1;
  info.alpha_bits = 8;
  info.alpha_exponent_bits = 0;
  info.alpha_premultiplied = JXL_FALSE;
  // Lossless needs the pixels stored in their original colour space.
  info.uses_original_profile = lossless ? JXL_TRUE : JXL_FALSE;
  RETURN_NULL_IF(JxlEncoderSetBasicInfo(encoder.get(), &info) != JXL_ENC_SUCCESS);

  JxlColorEncoding color_encoding;
  JxlColorEncodingSetToSRGB(&color_encoding, /*is_gray=*/JXL_FALSE);
  RETURN_NULL_IF(JxlEncoderSetColorEncoding(encoder.get(), &color_encoding) != JXL_ENC_SUCCESS);

  JxlEncoderFrameSettings* settings = JxlEncoderFrameSettingsCreate(encoder.get(), nullptr);
  RETURN_NULL_IF(settings == nullptr);

  SET_OPTION(JXL_ENC_FRAME_SETTING_EFFORT, options.effort);
  SET_OPTION(JXL_ENC_FRAME_SETTING_EPF, options.epf);
  SET_OPTION(JXL_ENC_FRAME_SETTING_DECODING_SPEED, options.decodingSpeedTier);
  RETURN_NULL_IF(JxlEncoderFrameSettingsSetFloatOption(settings,
                                                       JXL_ENC_FRAME_SETTING_PHOTON_NOISE,
                                                       options.photonNoiseIso) != JXL_ENC_SUCCESS);

  if (options.lossyPalette && modular) {
    SET_OPTION(JXL_ENC_FRAME_SETTING_LOSSY_PALETTE, 1);
    SET_OPTION(JXL_ENC_FRAME_SETTING_PALETTE_COLORS, 0);
    // Predictor "zero". Near-lossless assumes no squeeze (-R 0).
    SET_OPTION(JXL_ENC_FRAME_SETTING_MODULAR_PREDICTOR, 0);
    SET_OPTION(JXL_ENC_FRAME_SETTING_RESPONSIVE, 0);
  }

  if (lossless) {
    RETURN_NULL_IF(JxlEncoderSetFrameLossless(settings, JXL_TRUE) != JXL_ENC_SUCCESS);
  } else {
    // Quality settings roughly match libjpeg qualities.
    float distance;
    if (quality >= 30) {
      distance = 0.1 + (100 - quality) * 0.09;
    } else {
      distance = 6.4 + pow(2.5, (30 - quality) / 5.0f) / 6.25f;
    }
    if (distance > 25.0f) distance = 25.0f;
    RETURN_NULL_IF(JxlEncoderSetFrameDistance(settings, distance) != JXL_ENC_SUCCESS);
  }

  SET_OPTION(JXL_ENC_FRAME_SETTING_MODULAR, modular ? 1 : 0);

  if (options.progressive) {
    SET_OPTION(JXL_ENC_FRAME_SETTING_QPROGRESSIVE_AC, 1);
    if (!(options.lossyPalette && modular)) {
      SET_OPTION(JXL_ENC_FRAME_SETTING_RESPONSIVE, 1);
    }
    if (!modular) {
      SET_OPTION(JXL_ENC_FRAME_SETTING_PROGRESSIVE_DC, 1);
    }
  }

  JxlPixelFormat format = {4, JXL_TYPE_UINT8, JXL_LITTLE_ENDIAN, 0};
  RETURN_NULL_IF(image.size() < static_cast<size_t>(width) * height * 4);
  RETURN_NULL_IF(JxlEncoderAddImageFrame(settings, &format, image.data(), image.size()) !=
                 JXL_ENC_SUCCESS);
  JxlEncoderCloseInput(encoder.get());

  std::vector<uint8_t> output(64 * 1024);
  uint8_t* next_out = output.data();
  size_t avail_out = output.size();
  JxlEncoderStatus status = JXL_ENC_NEED_MORE_OUTPUT;
  while (status == JXL_ENC_NEED_MORE_OUTPUT) {
    status = JxlEncoderProcessOutput(encoder.get(), &next_out, &avail_out);
    if (status == JXL_ENC_NEED_MORE_OUTPUT) {
      size_t offset = next_out - output.data();
      output.resize(output.size() * 2);
      next_out = output.data() + offset;
      avail_out = output.size() - offset;
    }
  }
  RETURN_NULL_IF(status != JXL_ENC_SUCCESS);

  size_t size = next_out - output.data();
  // Looked up here rather than in a thread_local global: the single-threaded
  // build links libraries compiled with thread support, and its thread-local
  // storage is not set up reliably.
  return val::global("Uint8Array").new_(typed_memory_view(size, output.data()));
}

EMSCRIPTEN_BINDINGS(my_module) {
  value_object<JXLOptions>("JXLOptions")
      .field("effort", &JXLOptions::effort)
      .field("quality", &JXLOptions::quality)
      .field("progressive", &JXLOptions::progressive)
      .field("lossyPalette", &JXLOptions::lossyPalette)
      .field("decodingSpeedTier", &JXLOptions::decodingSpeedTier)
      .field("photonNoiseIso", &JXLOptions::photonNoiseIso)
      .field("lossyModular", &JXLOptions::lossyModular)
      .field("epf", &JXLOptions::epf);

  function("encode", &encode);
}

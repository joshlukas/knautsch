#include <emscripten/bind.h>
#include <emscripten/val.h>

#include <memory>

#include <jxl/cms.h>
#include <jxl/color_encoding.h>
#include <jxl/decode.h>
#include <jxl/decode_cxx.h>

using namespace emscripten;


// R, G, B, A
#define COMPONENTS_PER_PIXEL 4

#define EXPECT_TRUE(a)  \
  if (!(a)) {           \
    return val::null(); \
  }

#define EXPECT_EQ(a, b) EXPECT_TRUE((a) == (b));

val decode(std::string data) {
  auto dec = JxlDecoderMake(nullptr);
  EXPECT_TRUE(dec != nullptr);
  EXPECT_EQ(JXL_DEC_SUCCESS,
            JxlDecoderSubscribeEvents(
                dec.get(), JXL_DEC_BASIC_INFO | JXL_DEC_COLOR_ENCODING | JXL_DEC_FULL_IMAGE));
  // Lets the decoder convert any colour profile to sRGB itself.
  EXPECT_EQ(JXL_DEC_SUCCESS, JxlDecoderSetCms(dec.get(), *JxlGetDefaultCms()));
  EXPECT_EQ(JXL_DEC_SUCCESS, JxlDecoderSetUnpremultiplyAlpha(dec.get(), JXL_TRUE));

  auto next_in = (const uint8_t*)data.c_str();
  auto avail_in = data.size();
  EXPECT_EQ(JXL_DEC_SUCCESS, JxlDecoderSetInput(dec.get(), next_in, avail_in));
  JxlDecoderCloseInput(dec.get());

  EXPECT_EQ(JXL_DEC_BASIC_INFO, JxlDecoderProcessInput(dec.get()));
  JxlBasicInfo info;
  EXPECT_EQ(JXL_DEC_SUCCESS, JxlDecoderGetBasicInfo(dec.get(), &info));
  size_t pixel_count = static_cast<size_t>(info.xsize) * info.ysize;
  size_t component_count = pixel_count * COMPONENTS_PER_PIXEL;

  EXPECT_EQ(JXL_DEC_COLOR_ENCODING, JxlDecoderProcessInput(dec.get()));
  JxlColorEncoding srgb = {};
  srgb.color_space = JXL_COLOR_SPACE_RGB;
  srgb.white_point = JXL_WHITE_POINT_D65;
  srgb.primaries = JXL_PRIMARIES_SRGB;
  srgb.transfer_function = JXL_TRANSFER_FUNCTION_SRGB;
  srgb.rendering_intent = JXL_RENDERING_INTENT_RELATIVE;
  // Best effort: if the conversion isn't possible the pixels come out in the
  // image's own colour space, as a browser without colour management would show.
  JxlDecoderSetOutputColorProfile(dec.get(), &srgb, nullptr, 0);

  EXPECT_EQ(JXL_DEC_NEED_IMAGE_OUT_BUFFER, JxlDecoderProcessInput(dec.get()));
  static const JxlPixelFormat format = {COMPONENTS_PER_PIXEL, JXL_TYPE_UINT8, JXL_LITTLE_ENDIAN,
                                        0};
  size_t buffer_size;
  EXPECT_EQ(JXL_DEC_SUCCESS, JxlDecoderImageOutBufferSize(dec.get(), &format, &buffer_size));
  EXPECT_EQ(buffer_size, component_count);

  auto byte_pixels = std::make_unique<uint8_t[]>(component_count);
  EXPECT_EQ(JXL_DEC_SUCCESS, JxlDecoderSetImageOutBuffer(dec.get(), &format, byte_pixels.get(),
                                                         component_count));
  EXPECT_EQ(JXL_DEC_FULL_IMAGE, JxlDecoderProcessInput(dec.get()));

  // See the encoder for why these are not thread_local globals.
  val Uint8ClampedArray = val::global("Uint8ClampedArray");
  val ImageData = val::global("ImageData");
  return ImageData.new_(
      Uint8ClampedArray.new_(typed_memory_view(component_count, byte_pixels.get())), info.xsize,
      info.ysize);
}

EMSCRIPTEN_BINDINGS(my_module) {
  function("decode", &decode);
}

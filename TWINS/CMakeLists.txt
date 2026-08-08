cmake_minimum_required(VERSION 3.22)

project(TWINS VERSION 0.1.0 LANGUAGES CXX C)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# ---------------------------------------------------------------------------
# JUCE
# ---------------------------------------------------------------------------
# Resolution order: a JUCE checkout local to TWINS, one shared with the rest
# of this repo (../libs/JUCE), or a system-installed JUCE package.
#
#   git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git libs/JUCE
#
if(EXISTS "${CMAKE_SOURCE_DIR}/libs/JUCE/CMakeLists.txt")
    add_subdirectory(libs/JUCE juce_build)
elseif(EXISTS "${CMAKE_SOURCE_DIR}/../libs/JUCE/CMakeLists.txt")
    add_subdirectory(${CMAKE_SOURCE_DIR}/../libs/JUCE juce_build)
else()
    find_package(JUCE CONFIG REQUIRED)
endif()

# ---------------------------------------------------------------------------
# Plugin target
# ---------------------------------------------------------------------------
juce_add_plugin(TWINS
    COMPANY_NAME                "EduBeatsMusic"
    BUNDLE_ID                   "com.edubeatsmusic.twins"
    PLUGIN_MANUFACTURER_CODE    EBNP
    PLUGIN_CODE                 Twn1
    FORMATS                     VST3 AU Standalone
    PRODUCT_NAME                "TWINS"
    IS_SYNTH                    FALSE
    NEEDS_MIDI_INPUT            TRUE
    NEEDS_MIDI_OUTPUT           TRUE
    IS_MIDI_EFFECT              TRUE
    EDITOR_WANTS_KEYBOARD_FOCUS TRUE
    COPY_PLUGIN_AFTER_BUILD     TRUE
    VST3_CATEGORIES             Fx Instrument Tools
    AU_MAIN_TYPE                kAudioUnitType_MIDIProcessor
)
# AAX requires the proprietary Avid AAX SDK, which cannot be redistributed
# in this repository. To add an AAX target once you have the SDK:
#   1) set(AAX_SDK_PATH "/path/to/AAX_SDK" CACHE PATH "")
#   2) add AAX to the FORMATS list above
#   3) juce_set_aax_sdk_path(${AAX_SDK_PATH})

juce_generate_juce_header(TWINS)

target_sources(TWINS
    PRIVATE
        Source/Core/MusicTypes.h
        Source/Core/ScaleEngine.h
        Source/Core/ScaleEngine.cpp
        Source/Core/ChordEngine.h
        Source/Core/ChordEngine.cpp
        Source/Core/VoiceLeadingEngine.h
        Source/Core/VoiceLeadingEngine.cpp
        Source/Core/BassEngine.h
        Source/Core/BassEngine.cpp
        Source/Core/HumanizeEngine.h
        Source/Core/HumanizeEngine.cpp
        Source/Core/ProgressionEngine.h
        Source/Core/ProgressionEngine.cpp
        Source/Core/TwinsEngine.h
        Source/Core/TwinsEngine.cpp

        Source/KeyboardEngine/KeyboardEngine.h
        Source/KeyboardEngine/KeyboardEngine.cpp

        Source/Presets/PresetManager.h
        Source/Presets/PresetManager.cpp

        Source/Plugin/ParameterIDs.h
        Source/Plugin/PluginProcessor.h
        Source/Plugin/PluginProcessor.cpp
        Source/Plugin/PluginEditor.h
        Source/Plugin/PluginEditor.cpp
        Source/Plugin/TwinsLookAndFeel.h
        Source/Plugin/TwinsLookAndFeel.cpp
        Source/Plugin/KeyboardComponent.h
        Source/Plugin/KeyboardComponent.cpp
)

target_compile_definitions(TWINS
    PUBLIC
        JUCE_WEB_BROWSER=0
        JUCE_USE_CURL=0
        JUCE_VST3_CAN_REPLACE_VST2=0
)

target_link_libraries(TWINS
    PUBLIC
        juce::juce_recommended_config_flags
        juce::juce_recommended_lto_flags
        juce::juce_recommended_warning_flags
)

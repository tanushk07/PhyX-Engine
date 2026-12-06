# guide-code

Every code listing and every printed number in the guide comes from a program in this folder.
One folder per lesson (`l01-falling/`, `l02-bounce/`, ...), one `.cpp` per attempt.
Lesson pages include these files with `--8<-- "guide-code/<folder>/<file>.cpp"`, so the page always
shows the code that was compiled and run.

```
cmake -S guide-code -B build-guide
cmake --build build-guide
./build-guide/example_spring_attempts 1
```
